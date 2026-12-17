import csv
import io
import os
import re
import xml.etree.ElementTree as ET
import zipfile
from collections import defaultdict
from datetime import date, datetime, time, timedelta
from decimal import Decimal
from pathlib import Path
from urllib.parse import quote

from django.conf import settings
from django.contrib.auth.models import User
from django.db.models import Count, Q
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from .ai_scribe import summarize_conversation
from .models import (
    Appointment,
    Clinic,
    DoctorFormAssignment,
    DoctorProfile,
    HiddenDateRange,
    Patient,
    PatientBill,
    PatientVisit,
    PaymentReminder,
    SessionShareLog,
)
from .serializers import (
    AppointmentSerializer,
    ClinicSerializer,
    CreateAppointmentSerializer,
    HiddenDateRangeSerializer,
    LoginSerializer,
    PatientBillSerializer,
    PatientSerializer,
    PatientVisitSerializer,
    PaymentReminderSerializer,
    SessionShareLogSerializer,
    serialize_user_payload,
)


def _get_doctor_profile(user):
    profile, _ = DoctorProfile.objects.get_or_create(
        user=user,
        defaults={'doctor_code': f'HPL{6330 + user.id}'},
    )
    return profile


def _assert_clinic_access(profile, clinic):
    """Ensure non-super-admin users can only access their assigned clinic centers."""
    if profile.role == DoctorProfile.ROLE_SUPER_ADMIN:
        return
    if profile.clinics.exists() and not profile.clinics.filter(id=clinic.id).exists():
        raise PermissionDenied('You do not have access to this clinic center.')


def _assert_appointment_access(profile, appointment):
    """Ensure center admins/doctors only access their center, and doctors only access their own appointments."""
    _assert_clinic_access(profile, appointment.clinic)
    if profile.role != DoctorProfile.ROLE_DOCTOR:
        return
    if appointment.doctor_id != profile.id:
        raise PermissionDenied('You can only access appointments assigned to you.')


def _assert_patient_access(profile, patient):
    """Ensure center admins/doctors only access their center, and doctors only access their own patients."""
    _assert_clinic_access(profile, patient.clinic)
    if profile.role != DoctorProfile.ROLE_DOCTOR:
        return
    if Appointment.objects.filter(clinic=patient.clinic).exists():
        has_access = (
            Appointment.objects.filter(patient=patient, doctor=profile).exists()
            or PatientVisit.objects.filter(patient=patient, appointment__doctor=profile).exists()
        )
        if not has_access:
            raise PermissionDenied('You do not have access to this patient.')


def _generate_patient_code(clinic):
    next_num = Patient.objects.filter(clinic=clinic).count() + 1001
    return f'UH-{clinic.id}{next_num}'


def _get_active_hidden_ranges(clinic):
    return list(HiddenDateRange.objects.filter(clinic=clinic, is_active=True))


def _is_date_hidden(clinic, target_date):
    return HiddenDateRange.objects.filter(
        clinic=clinic,
        is_active=True,
        from_date__lte=target_date,
        to_date__gte=target_date,
    ).exists()


def _exclude_hidden_dates(clinic, queryset, field_name):
    for rng in _get_active_hidden_ranges(clinic):
        queryset = queryset.exclude(**{f'{field_name}__range': (rng.from_date, rng.to_date)})
    return queryset


class LoginAPIView(APIView):
    """Authenticate a doctor and return JWT tokens plus profile summary."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(serializer.validated_data, status=status.HTTP_200_OK)


class MeAPIView(APIView):
    """Return the currently authenticated doctor/admin profile."""

    def get(self, request):
        _get_doctor_profile(request.user)
        return Response(serialize_user_payload(request.user))


class ClinicListAPIView(APIView):
    """List clinics accessible to the logged-in doctor or super admin."""

    def get(self, request):
        profile = _get_doctor_profile(request.user)
        if profile.role == DoctorProfile.ROLE_SUPER_ADMIN:
            clinics = Clinic.objects.filter(is_active=True).annotate(
                patient_count=Count('patients', distinct=True)
            )
        else:
            clinics = profile.clinics.filter(is_active=True).annotate(
                patient_count=Count('patients', distinct=True)
            )
            if not clinics.exists():
                clinics = Clinic.objects.filter(is_active=True).annotate(
                    patient_count=Count('patients', distinct=True)
                )
        serializer = ClinicSerializer(clinics, many=True)
        return Response({'clinics': serializer.data})


class SelectClinicAPIView(APIView):
    """Confirm clinic selection for the active clinical session."""

    def post(self, request, clinic_id):
        profile = _get_doctor_profile(request.user)
        clinic = get_object_or_404(Clinic, id=clinic_id, is_active=True)
        _assert_clinic_access(profile, clinic)
        if profile.clinics.exists() and not profile.clinics.filter(id=clinic.id).exists():
            return Response(
                {'detail': 'You do not have access to this clinic.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response(
            {
                'clinic': ClinicSerializer(clinic).data,
                'doctor_code': profile.doctor_code,
            }
        )


class DashboardSummaryAPIView(APIView):
    """Return dashboard counts and filtered queue for a clinic, date, and category."""

    def get(self, request):
        profile = _get_doctor_profile(request.user)
        clinic_id = request.query_params.get('clinic_id')
        if not clinic_id:
            return Response(
                {'detail': 'clinic_id query parameter is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        clinic = get_object_or_404(Clinic, id=clinic_id, is_active=True)
        _assert_clinic_access(profile, clinic)

        date_str = request.query_params.get('date')
        try:
            target_date = datetime.strptime(date_str, '%Y-%m-%d').date() if date_str else date.today()
        except ValueError:
            target_date = date.today()

        category = request.query_params.get('category', Appointment.CATEGORY_TELE_CONSULT)
        status_filter = request.query_params.get('status', '').strip()
        search_query = request.query_params.get('search', '').strip()

        base_qs = Appointment.objects.filter(
            clinic=clinic,
            scheduled_date=target_date,
        ).select_related('patient', 'clinic', 'doctor')
        if profile.role == DoctorProfile.ROLE_DOCTOR:
            base_qs = base_qs.filter(doctor=profile)
        base_qs = _exclude_hidden_dates(clinic, base_qs, 'scheduled_date')
        active_hidden = _get_active_hidden_ranges(clinic)
        is_date_hidden = _is_date_hidden(clinic, target_date)

        category_qs = base_qs.filter(category=category) if category != 'all' else base_qs

        pending_statuses = [
            Appointment.STATUS_BOOKED,
            Appointment.STATUS_ARRIVED,
            Appointment.STATUS_ON_GOING,
            Appointment.STATUS_PENDING,
            Appointment.STATUS_IN_PROGRESS,
        ]
        completed_statuses = [
            Appointment.STATUS_REVIEWED,
            Appointment.STATUS_COMPLETE,
        ]
        total_count = category_qs.exclude(status=Appointment.STATUS_CANCELLED).count()
        pending_count = category_qs.filter(status__in=pending_statuses).count()
        complete_count = category_qs.filter(status__in=completed_statuses).count()

        # Tab counts across categories for the selected date
        tab_counts = {
            'appointments': base_qs.filter(category=Appointment.CATEGORY_APPOINTMENT)
            .exclude(status=Appointment.STATUS_CANCELLED)
            .count(),
            'consults': base_qs.filter(category=Appointment.CATEGORY_CONSULT)
            .exclude(status=Appointment.STATUS_CANCELLED)
            .count(),
            'tele_consults': base_qs.filter(category=Appointment.CATEGORY_TELE_CONSULT)
            .exclude(status=Appointment.STATUS_CANCELLED)
            .count(),
        }

        filtered_qs = category_qs
        if status_filter == 'pending':
            filtered_qs = filtered_qs.filter(status__in=pending_statuses)
        elif status_filter == 'complete':
            filtered_qs = filtered_qs.filter(status__in=completed_statuses)

        if search_query:
            filtered_qs = filtered_qs.filter(
                Q(patient__full_name__icontains=search_query)
                | Q(patient__patient_code__icontains=search_query)
                | Q(patient__phone__icontains=search_query)
                | Q(purpose__icontains=search_query)
                | Q(chief_complaint__icontains=search_query)
            )

        clinic_doctors = (
            DoctorProfile.objects.select_related('user')
            .filter(Q(clinics=clinic) | Q(role=DoctorProfile.ROLE_SUPER_ADMIN), user__is_active=True)
            .distinct()
            .order_by('id')
        )
        doctors_payload = [
            {
                'id': d.id,
                'full_name': d.user.get_full_name() or d.user.username,
                'username': d.user.username,
                'doctor_code': d.doctor_code,
            }
            for d in clinic_doctors
        ]

        return Response(
            {
                'clinic': ClinicSerializer(clinic).data,
                'doctor_code': profile.doctor_code,
                'date': target_date.isoformat(),
                'category': category,
                'is_date_hidden': is_date_hidden,
                'hidden_ranges_count': len(active_hidden),
                'counts': {
                    'total': total_count,
                    'pending': pending_count,
                    'complete': complete_count,
                },
                'tab_counts': tab_counts,
                'doctors': doctors_payload,
                'appointments': AppointmentSerializer(filtered_qs, many=True).data,
            }
        )


class AppointmentCreateAPIView(APIView):
    """Create a new appointment, consult, or tele-consult for a clinic."""

    def post(self, request):
        profile = _get_doctor_profile(request.user)
        serializer = CreateAppointmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        clinic = get_object_or_404(Clinic, id=data['clinic_id'], is_active=True)
        _assert_clinic_access(profile, clinic)
        if data.get('patient_id'):
            patient = get_object_or_404(Patient, id=data['patient_id'], clinic=clinic)
            _assert_patient_access(profile, patient)
        else:
            patient = Patient.objects.create(
                clinic=clinic,
                patient_code=_generate_patient_code(clinic),
                salutation=data.get('salutation', '').strip(),
                full_name=data['full_name'].strip(),
                age=data.get('age', 6),
                age_unit=data.get('age_unit', 'Years'),
                date_of_birth=data.get('date_of_birth'),
                gender=data.get('gender', 'Male'),
                phone=data.get('phone', '').strip() or '9876543210',
                preferred_language=data.get('preferred_language', 'English'),
                city=data.get('city', '').strip(),
                address=data.get('address', '').strip(),
                pin_code=data.get('pin_code', '').strip(),
                guardian_name=data.get('guardian_name', '').strip(),
                blood_group=data.get('blood_group', '').strip(),
                email=data.get('email', '').strip(),
            )

        token_num = (
            Appointment.objects.filter(
                clinic=clinic,
                scheduled_date=data['scheduled_date'],
            ).count()
            + 1
        )
        meeting_link = (
            f'https://tele.utagehealthcare.in/room/{clinic.clinic_code.lower()}-{token_num}'
            if data['category'] == Appointment.CATEGORY_TELE_CONSULT
            else ''
        )

        default_status = (
            Appointment.STATUS_BOOKED
            if data['category'] == Appointment.CATEGORY_APPOINTMENT
            else Appointment.STATUS_PENDING
        )
        purpose_text = (
            data.get('purpose', '').strip()
            or data.get('chief_complaint', '').strip()
            or 'General Consultation'
        )
        appointment = Appointment.objects.create(
            clinic=clinic,
            doctor=profile,
            patient=patient,
            category=data['category'],
            status=default_status,
            scheduled_date=data['scheduled_date'],
            scheduled_time=data['scheduled_time'],
            token_number=token_num,
            wait_minutes=15,
            purpose=purpose_text,
            chief_complaint=data.get('chief_complaint', '').strip() or purpose_text,
            notes=data.get('notes', '').strip(),
            meeting_link=meeting_link,
        )

        return Response(AppointmentSerializer(appointment).data, status=status.HTTP_201_CREATED)


class AppointmentStatusUpdateAPIView(APIView):
    """Update status or clinical notes for an appointment."""

    def patch(self, request, appointment_id):
        profile = _get_doctor_profile(request.user)
        appointment = get_object_or_404(Appointment, id=appointment_id)
        _assert_appointment_access(profile, appointment)
        new_status = request.data.get('status')
        valid_statuses = {choice[0] for choice in Appointment.STATUS_CHOICES}
        if new_status and new_status not in valid_statuses:
            return Response(
                {'detail': 'Invalid appointment status.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if new_status:
            appointment.status = new_status
        if 'doctor_id' in request.data and request.data['doctor_id']:
            if profile.role == DoctorProfile.ROLE_DOCTOR and int(request.data['doctor_id']) != profile.id:
                raise PermissionDenied('Doctors cannot reassign appointments to another doctor.')
            appointment.doctor = get_object_or_404(DoctorProfile, id=request.data['doctor_id'])
        if 'notes' in request.data:
            appointment.notes = request.data.get('notes', '')
        if 'transcript' in request.data:
            appointment.transcript = request.data.get('transcript', '')
        appointment.save()
        return Response(AppointmentSerializer(appointment).data)


class AppointmentAISummarizeAPIView(APIView):
    """Analyze a recorded doctor-patient conversation and return an AI clinical summary."""

    def post(self, request, appointment_id):
        profile = _get_doctor_profile(request.user)
        appointment = get_object_or_404(Appointment, id=appointment_id)
        _assert_appointment_access(profile, appointment)
        transcript = str(request.data.get('transcript', '')).strip()
        if not transcript:
            return Response(
                {'detail': 'Please record or enter a conversation transcript first.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        patient_context = {
            'patient_name': appointment.patient.full_name,
            'patient_code': appointment.patient.patient_code,
            'age': appointment.patient.age,
            'gender': appointment.patient.gender,
            'purpose': appointment.purpose or appointment.chief_complaint,
            'clinic': appointment.clinic.name,
        }
        summary = summarize_conversation(transcript, patient_context)
        appointment.transcript = transcript
        appointment.ai_summary = summary
        if request.data.get('apply_to_notes'):
            appointment.notes = summary.get('suggested_clinical_note', appointment.notes)
        appointment.save()

        return Response(
            {
                'transcript': appointment.transcript,
                'ai_summary': summary,
                'appointment': AppointmentSerializer(appointment).data,
            },
            status=status.HTTP_200_OK,
        )


class AppointmentSendSessionAPIView(APIView):
    """Send consultation session summary & care plan to patient or parents."""

    def get(self, request, appointment_id):
        profile = _get_doctor_profile(request.user)
        appointment = get_object_or_404(Appointment, id=appointment_id)
        _assert_appointment_access(profile, appointment)
        logs = SessionShareLog.objects.filter(appointment=appointment)
        return Response({'share_history': SessionShareLogSerializer(logs, many=True).data})

    def post(self, request, appointment_id):
        profile = _get_doctor_profile(request.user)
        appointment = get_object_or_404(
            Appointment.objects.select_related('patient', 'clinic', 'doctor'),
            id=appointment_id,
        )
        _assert_appointment_access(profile, appointment)
        patient = appointment.patient

        recipient_type = request.data.get('recipient_type', SessionShareLog.RECIPIENT_PARENTS)
        if recipient_type not in {
            SessionShareLog.RECIPIENT_PATIENT,
            SessionShareLog.RECIPIENT_PARENTS,
            SessionShareLog.RECIPIENT_BOTH,
        }:
            recipient_type = SessionShareLog.RECIPIENT_PARENTS

        channel = str(request.data.get('channel', 'WhatsApp')).strip() or 'WhatsApp'
        language = str(request.data.get('language', 'en')).strip() or 'en'
        recipient_phone = str(request.data.get('recipient_phone', '')).strip() or patient.phone
        recipient_email = str(request.data.get('recipient_email', '')).strip() or patient.email

        if recipient_type == SessionShareLog.RECIPIENT_PATIENT:
            default_name = patient.full_name
        elif recipient_type == SessionShareLog.RECIPIENT_PARENTS:
            default_name = patient.guardian_name or f'Parent/Guardian of {patient.full_name}'
        else:
            parent_label = patient.guardian_name or 'Parents'
            default_name = f'{patient.full_name} & {parent_label}'

        recipient_name = str(request.data.get('recipient_name', '')).strip() or default_name
        custom_message = str(request.data.get('message_body', '')).strip()

        if not custom_message:
            summary = appointment.ai_summary or {}
            multi = summary.get('multilingual_summaries') or {}
            if language == 'all' and multi:
                parts = [
                    multi[k]['concise_summary']
                    for k in ('en', 'mr', 'hi')
                    if k in multi and multi[k].get('concise_summary')
                ]
                summary_text = '\n\n'.join(parts)
            elif language in multi and multi[language].get('concise_summary'):
                summary_text = multi[language]['concise_summary']
            else:
                summary_text = summary.get('concise_summary') or appointment.notes or (
                    f'Consultation completed for {patient.full_name} at {appointment.clinic.name}.'
                )
            custom_message = (
                f'UtageHealthCare — {appointment.clinic.name}\n'
                f'Patient: {patient.full_name} ({patient.patient_code})\n\n'
                f'{summary_text}'
            )

        log = SessionShareLog.objects.create(
            appointment=appointment,
            patient=patient,
            recipient_type=recipient_type,
            recipient_name=recipient_name,
            recipient_phone=recipient_phone,
            recipient_email=recipient_email,
            channel=channel,
            language=language,
            message_body=custom_message,
        )

        digits = ''.join(ch for ch in recipient_phone if ch.isdigit())
        if len(digits) == 10:
            digits = f'91{digits}'
        whatsapp_url = f'https://wa.me/{digits}?text={quote(custom_message)}' if digits else ''
        mailto_url = (
            f"mailto:{recipient_email}?subject={quote(f'Consultation Summary - {patient.full_name}')}"
            f"&body={quote(custom_message)}"
            if recipient_email
            else ''
        )

        all_logs = SessionShareLog.objects.filter(appointment=appointment)
        return Response(
            {
                'share_log': SessionShareLogSerializer(log).data,
                'share_history': SessionShareLogSerializer(all_logs, many=True).data,
                'whatsapp_url': whatsapp_url,
                'mailto_url': mailto_url,
            },
            status=status.HTTP_201_CREATED,
        )


def _build_visit_pad_payload(appointment):
    patient = appointment.patient
    visits = list(PatientVisit.objects.filter(patient=patient).order_by('-visit_date', '-visit_number', '-id'))
    latest_visit = visits[0] if visits else None
    earliest_visit = visits[-1] if visits else None

    since_date = earliest_visit.visit_date if earliest_visit else patient.created_at.date()
    next_visit_date = latest_visit.next_visit_date if latest_visit else None
    late_days = 0
    if next_visit_date and date.today() > next_visit_date:
        late_days = (date.today() - next_visit_date).days

    visit_count = max(len(visits), patient.total_visits or 0)
    assigned_forms = []
    if appointment.doctor:
        assigned_forms = [
            {
                'id': fa.id,
                'template_filename': fa.template_filename,
                'template_title': fa.template_title,
                'category': fa.category,
                'field_config': fa.field_config or [],
                'is_active': fa.is_active,
            }
            for fa in DoctorFormAssignment.objects.filter(
                doctor=appointment.doctor,
                is_active=True,
            ).order_by('-updated_at')
        ]

    latest_form_responses = {}
    for v in reversed(visits):
        if isinstance(v.form_responses, dict):
            for tpl_key, vals in v.form_responses.items():
                if isinstance(vals, dict):
                    existing = latest_form_responses.get(tpl_key, {})
                    latest_form_responses[tpl_key] = {**existing, **vals}

    return {
        'appointment': AppointmentSerializer(appointment).data,
        'patient': PatientSerializer(patient).data,
        'assigned_forms': assigned_forms,
        'latest_form_responses': latest_form_responses,
        'visit_summary': {
            'visit_number': visit_count + 1,
            'past_visits_count': len(visits),
            'since_date': since_date.isoformat() if since_date else None,
            'next_visit_date': next_visit_date.isoformat() if next_visit_date else None,
            'late_days': late_days,
        },
        'past_visits': PatientVisitSerializer(visits, many=True).data,
    }


class VisitPadDetailAPIView(APIView):
    """Retrieve full Visit Pad history or create a new clinical visit & Rx record."""

    def get(self, request, appointment_id):
        profile = _get_doctor_profile(request.user)
        appointment = get_object_or_404(
            Appointment.objects.select_related('patient', 'clinic', 'doctor'),
            id=appointment_id,
        )
        _assert_appointment_access(profile, appointment)
        return Response(_build_visit_pad_payload(appointment), status=status.HTTP_200_OK)

    def post(self, request, appointment_id):
        profile = _get_doctor_profile(request.user)
        appointment = get_object_or_404(
            Appointment.objects.select_related('patient', 'clinic', 'doctor'),
            id=appointment_id,
        )
        _assert_appointment_access(profile, appointment)
        patient = appointment.patient
        visit_date_str = request.data.get('visit_date')
        try:
            visit_date = (
                datetime.strptime(visit_date_str, '%Y-%m-%d').date()
                if visit_date_str
                else date.today()
            )
        except ValueError:
            visit_date = date.today()

        next_visit_str = request.data.get('next_visit_date')
        next_visit_date = None
        if next_visit_str:
            try:
                next_visit_date = datetime.strptime(next_visit_str, '%Y-%m-%d').date()
            except ValueError:
                next_visit_date = None

        existing_count = PatientVisit.objects.filter(patient=patient).count()
        visit_num = max(existing_count, patient.total_visits or 0) + 1

        prescriptions = request.data.get('prescriptions', [])
        if not isinstance(prescriptions, list):
            prescriptions = []

        doctor_name = (
            request.data.get('doctor_name', '').strip()
            or appointment.doctor.user.get_full_name()
            or 'Prashant R. Utage'
        )

        form_responses = request.data.get('form_responses', {})
        if not isinstance(form_responses, dict):
            form_responses = {}

        PatientVisit.objects.create(
            patient=patient,
            clinic=appointment.clinic,
            appointment=appointment,
            doctor_name=doctor_name,
            visit_date=visit_date,
            visit_number=visit_num,
            chief_complaints=str(request.data.get('chief_complaints', '')).strip(),
            diagnosis=str(request.data.get('diagnosis', '')).strip(),
            prescriptions=prescriptions,
            advice=str(request.data.get('advice', '')).strip(),
            referred_to=str(request.data.get('referred_to', '')).strip(),
            tests_requested=str(request.data.get('tests_requested', '')).strip(),
            next_visit_date=next_visit_date,
            form_responses=form_responses,
        )

        patient.total_visits = visit_num
        patient.last_visit_date = visit_date
        patient.save()

        if request.data.get('mark_reviewed', True):
            appointment.status = Appointment.STATUS_REVIEWED
            appointment.save()

        return Response(_build_visit_pad_payload(appointment), status=status.HTTP_201_CREATED)


class PatientTagsAPIView(APIView):
    """Update patient tags from the Visit Pad header."""

    def patch(self, request, patient_id):
        profile = _get_doctor_profile(request.user)
        patient = get_object_or_404(Patient, id=patient_id)
        _assert_patient_access(profile, patient)
        tags = request.data.get('tags', [])
        if not isinstance(tags, list):
            return Response({'detail': 'tags must be a list.'}, status=status.HTTP_400_BAD_REQUEST)
        cleaned = [str(t).strip() for t in tags if str(t).strip()]
        patient.tags = cleaned
        patient.save()
        return Response({'tags': patient.tags}, status=status.HTTP_200_OK)


def _build_patient_account_payload(patient):
    bills = list(PatientBill.objects.filter(patient=patient).order_by('-bill_date', '-id'))
    reminders = list(PaymentReminder.objects.filter(patient=patient).order_by('due_date', '-id'))
    appointments = list(
        Appointment.objects.filter(patient=patient)
        .select_related('patient', 'clinic', 'doctor')
        .order_by('-scheduled_date', '-id')
    )
    visits = list(PatientVisit.objects.filter(patient=patient).order_by('-visit_date', '-visit_number', '-id'))

    today = date.today()
    total_billed = sum(float(b.net_amount) for b in bills)
    total_paid = sum(float(b.paid_amount) for b in bills)
    total_due = sum(max(0.0, float(b.net_amount) - float(b.paid_amount)) for b in bills)
    today_paid = sum(float(b.paid_amount) for b in bills if b.bill_date == today)
    due_count = sum(1 for b in bills if float(b.net_amount) - float(b.paid_amount) > 0.01)

    paid_bills = [b for b in bills if float(b.paid_amount) > 0]
    last_payment_bill = paid_bills[0] if paid_bills else None
    if last_payment_bill:
        days_diff = (today - last_payment_bill.bill_date).days
        when_str = 'Today' if days_diff <= 0 else ('1 day ago' if days_diff == 1 else f'{days_diff} days ago')
        last_payment_text = f'Last Payment : {when_str} for {last_payment_bill.service_name}'
    else:
        last_payment_text = 'Last Payment : No payments recorded yet'

    upcoming_appts = [a for a in appointments if a.scheduled_date >= today]
    next_visit_dates = [v.next_visit_date for v in visits if v.next_visit_date and v.next_visit_date >= today]
    next_date = None
    if upcoming_appts:
        next_date = min(a.scheduled_date for a in upcoming_appts)
    elif next_visit_dates:
        next_date = min(next_visit_dates)
    elif visits and visits[0].next_visit_date:
        next_date = visits[0].next_visit_date
    next_appt_text = f"Next Appt : {next_date.strftime('%d %b %y')}" if next_date else 'Next Appt : Not scheduled'

    # Line chart series grouped chronologically by month-year or bill date
    monthly_buckets = defaultdict(lambda: {'billed': 0.0, 'paid': 0.0, 'due': 0.0, 'sort_key': ''})
    for b in sorted(bills, key=lambda x: x.bill_date):
        key = b.bill_date.strftime('%b %y')
        monthly_buckets[key]['sort_key'] = b.bill_date.strftime('%Y-%m')
        monthly_buckets[key]['billed'] += float(b.net_amount)
        monthly_buckets[key]['paid'] += float(b.paid_amount)
        monthly_buckets[key]['due'] += max(0.0, float(b.net_amount) - float(b.paid_amount))

    line_series = [
        {
            'label': k,
            'billed': round(v['billed'], 2),
            'paid': round(v['paid'], 2),
            'due': round(v['due'], 2),
        }
        for k, v in sorted(monthly_buckets.items(), key=lambda kv: kv[1]['sort_key'])
    ]

    # Bar chart series grouped by service category
    service_buckets = defaultdict(lambda: {'billed': 0.0, 'paid': 0.0, 'due': 0.0})
    for b in bills:
        service_buckets[b.service_name]['billed'] += float(b.net_amount)
        service_buckets[b.service_name]['paid'] += float(b.paid_amount)
        service_buckets[b.service_name]['due'] += max(0.0, float(b.net_amount) - float(b.paid_amount))

    bar_series = [
        {
            'service': svc,
            'billed': round(vals['billed'], 2),
            'paid': round(vals['paid'], 2),
            'due': round(vals['due'], 2),
        }
        for svc, vals in service_buckets.items()
    ]

    latest_appt = appointments[0] if appointments else None

    return {
        'patient': PatientSerializer(patient).data,
        'latest_appointment_id': latest_appt.id if latest_appt else None,
        'summary': {
            'total_billed': round(total_billed, 2),
            'total_paid': round(total_paid, 2),
            'total_due': round(total_due, 2),
            'today_paid': round(today_paid, 2),
            'due_count': due_count,
            'last_payment_text': last_payment_text,
            'next_appt_text': next_appt_text,
        },
        'bills': PatientBillSerializer(bills, many=True).data,
        'reminders': PaymentReminderSerializer(reminders, many=True).data,
        'appointments': AppointmentSerializer(appointments, many=True).data,
        'visits': PatientVisitSerializer(visits, many=True).data,
        'charts': {
            'line_series': line_series,
            'bar_series': bar_series,
        },
    }


class PatientAccountAPIView(APIView):
    """Retrieve or update patient billing account, payment totals, reminders, and charts."""

    def get(self, request, patient_id):
        profile = _get_doctor_profile(request.user)
        patient = get_object_or_404(Patient, id=patient_id)
        _assert_patient_access(profile, patient)
        return Response(_build_patient_account_payload(patient), status=status.HTTP_200_OK)

    def patch(self, request, patient_id):
        profile = _get_doctor_profile(request.user)
        patient = get_object_or_404(Patient, id=patient_id)
        _assert_patient_access(profile, patient)
        editable = [
            'salutation',
            'full_name',
            'age',
            'age_unit',
            'gender',
            'phone',
            'preferred_language',
            'city',
            'address',
            'pin_code',
            'guardian_name',
            'blood_group',
            'email',
        ]
        for field in editable:
            if field in request.data:
                setattr(patient, field, request.data[field])
        patient.save()
        return Response(_build_patient_account_payload(patient), status=status.HTTP_200_OK)


class PatientBillCreateAPIView(APIView):
    """Add a new service bill line item to a patient's account."""

    def post(self, request, patient_id):
        profile = _get_doctor_profile(request.user)
        patient = get_object_or_404(Patient, id=patient_id)
        _assert_patient_access(profile, patient)
        service_name = str(request.data.get('service_name', '')).strip()
        if not service_name:
            return Response({'detail': 'service_name is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            unit_price = Decimal(str(request.data.get('unit_price', 0)))
            discount = Decimal(str(request.data.get('discount', 0)))
            paid_amount = Decimal(str(request.data.get('paid_amount', 0)))
        except Exception:
            return Response({'detail': 'Invalid numeric billing value.'}, status=status.HTTP_400_BAD_REQUEST)

        net_amount = max(Decimal('0.00'), unit_price - discount)
        paid_amount = min(net_amount, max(Decimal('0.00'), paid_amount))
        if paid_amount >= net_amount:
            bill_status = PatientBill.STATUS_PAID
        elif paid_amount > 0:
            bill_status = PatientBill.STATUS_PARTIAL
        else:
            bill_status = PatientBill.STATUS_DUE

        bill_num = f'INV-{patient.id}-{PatientBill.objects.filter(patient=patient).count() + 101}'
        PatientBill.objects.create(
            patient=patient,
            clinic=patient.clinic,
            bill_number=bill_num,
            service_name=service_name,
            unit_price=unit_price,
            discount=discount,
            net_amount=net_amount,
            paid_amount=paid_amount,
            bill_date=date.today(),
            status=bill_status,
            notes=str(request.data.get('notes', '')).strip(),
        )
        return Response(_build_patient_account_payload(patient), status=status.HTTP_201_CREATED)


class PatientBillPayAPIView(APIView):
    """Record payment against an existing due bill."""

    def post(self, request, patient_id, bill_id):
        profile = _get_doctor_profile(request.user)
        patient = get_object_or_404(Patient, id=patient_id)
        _assert_patient_access(profile, patient)
        bill = get_object_or_404(PatientBill, id=bill_id, patient=patient)
        amount_raw = request.data.get('amount')
        if amount_raw is None:
            bill.paid_amount = bill.net_amount
        else:
            add_amt = Decimal(str(amount_raw))
            bill.paid_amount = min(bill.net_amount, bill.paid_amount + max(Decimal('0.00'), add_amt))

        if bill.paid_amount >= bill.net_amount:
            bill.status = PatientBill.STATUS_PAID
        elif bill.paid_amount > 0:
            bill.status = PatientBill.STATUS_PARTIAL
        bill.save()
        return Response(_build_patient_account_payload(patient), status=status.HTTP_200_OK)


class PatientReminderCreateAPIView(APIView):
    """Create or send a payment / follow-up reminder for a patient."""

    def post(self, request, patient_id):
        profile = _get_doctor_profile(request.user)
        patient = get_object_or_404(Patient, id=patient_id)
        _assert_patient_access(profile, patient)
        title = str(request.data.get('title', '')).strip() or 'Payment & Follow-up Reminder'
        due_str = request.data.get('due_date')
        try:
            due_date = datetime.strptime(due_str, '%Y-%m-%d').date() if due_str else date.today() + timedelta(days=7)
        except ValueError:
            due_date = date.today() + timedelta(days=7)

        amount = Decimal(str(request.data.get('amount', 0) or 0))
        channel = str(request.data.get('channel', 'WhatsApp / SMS')).strip()
        rem_status = str(request.data.get('status', 'sent')).strip()

        PaymentReminder.objects.create(
            patient=patient,
            title=title,
            due_date=due_date,
            amount=amount,
            channel=channel,
            status=rem_status,
        )
        return Response(_build_patient_account_payload(patient), status=status.HTTP_201_CREATED)


class ConsultationsListAPIView(APIView):
    """List clinic consultation patients filtered by date range and pagination."""

    def get(self, request):
        profile = _get_doctor_profile(request.user)
        clinic_id = request.query_params.get('clinic_id')
        if not clinic_id:
            return Response(
                {'detail': 'clinic_id query parameter is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        clinic = get_object_or_404(Clinic, id=clinic_id, is_active=True)
        _assert_clinic_access(profile, clinic)

        today = date.today()
        from_str = request.query_params.get('from_date')
        to_str = request.query_params.get('to_date')
        try:
            from_date = datetime.strptime(from_str, '%Y-%m-%d').date() if from_str else today - timedelta(days=30)
        except ValueError:
            from_date = today - timedelta(days=30)
        try:
            to_date = datetime.strptime(to_str, '%Y-%m-%d').date() if to_str else today
        except ValueError:
            to_date = today

        search = request.query_params.get('search', '').strip()
        try:
            page = max(1, int(request.query_params.get('page', 1)))
        except ValueError:
            page = 1
        try:
            page_size = min(100, max(1, int(request.query_params.get('page_size', 50))))
        except ValueError:
            page_size = 50

        visible_patient_qs = _exclude_hidden_dates(
            clinic,
            Patient.objects.filter(clinic=clinic, last_visit_date__range=(from_date, to_date)),
            'last_visit_date',
        )
        visible_appt_qs = _exclude_hidden_dates(
            clinic,
            Appointment.objects.filter(clinic=clinic, scheduled_date__range=(from_date, to_date)),
            'scheduled_date',
        )
        caller_profile = _get_doctor_profile(request.user)
        if caller_profile.role == DoctorProfile.ROLE_DOCTOR:
            visible_appt_qs = visible_appt_qs.filter(doctor=caller_profile)
            doc_patient_ids = set(
                Appointment.objects.filter(clinic=clinic, doctor=caller_profile).values_list('patient_id', flat=True)
            ) | set(
                PatientVisit.objects.filter(clinic=clinic, appointment__doctor=caller_profile).values_list('patient_id', flat=True)
            )
            qs = (
                Patient.objects.filter(clinic=clinic, id__in=doc_patient_ids)
                .filter(
                    Q(id__in=visible_patient_qs.values_list('id', flat=True))
                    | Q(id__in=visible_appt_qs.values_list('patient_id', flat=True))
                )
                .distinct()
                .order_by('-last_visit_date', '-id')
            )
        else:
            qs = (
                Patient.objects.filter(clinic=clinic)
                .filter(
                    Q(id__in=visible_patient_qs.values_list('id', flat=True))
                    | Q(id__in=visible_appt_qs.values_list('patient_id', flat=True))
                )
                .distinct()
                .order_by('-last_visit_date', '-id')
            )

        if search:
            qs = qs.filter(
                Q(full_name__icontains=search)
                | Q(patient_code__icontains=search)
                | Q(phone__icontains=search)
            )

        total = qs.count()
        offset = (page - 1) * page_size
        page_items = list(qs[offset : offset + page_size])

        results = []
        for patient in page_items:
            latest_appt = patient.appointments.select_related('doctor__user').order_by('-scheduled_date', '-id').first()
            last_visit = patient.last_visit_date or (latest_appt.scheduled_date if latest_appt else None)
            results.append(
                {
                    'id': patient.id,
                    'patient_code': patient.patient_code,
                    'full_name': patient.full_name,
                    'age': patient.age,
                    'age_unit': patient.age_unit or 'Years',
                    'gender': patient.gender,
                    'phone': patient.phone,
                    'last_visit': last_visit.isoformat() if last_visit else None,
                    'appointment_id': latest_appt.id if latest_appt else None,
                    'purpose': (latest_appt.chief_complaint or 'Developmental Follow-up') if latest_appt else 'Developmental Follow-up',
                    'doctor_name': (latest_appt.doctor.user.get_full_name() or latest_appt.doctor.user.username) if latest_appt else 'Dr. Rajesh Utage',
                    'status': latest_appt.status if latest_appt else Appointment.STATUS_REVIEWED,
                }
            )

        start_index = offset + 1 if total > 0 and results else 0
        end_index = offset + len(results)
        return Response(
            {
                'from_date': from_date.isoformat(),
                'to_date': to_date.isoformat(),
                'total': total,
                'page': page,
                'page_size': page_size,
                'start_index': start_index,
                'end_index': end_index,
                'results': results,
            },
            status=status.HTTP_200_OK,
        )


class PatientSearchAPIView(APIView):
    """Search patients inside the selected clinic."""

    def get(self, request):
        profile = _get_doctor_profile(request.user)
        clinic_id = request.query_params.get('clinic_id')
        q = request.query_params.get('q', '').strip()
        qs = Patient.objects.all()
        if clinic_id:
            clinic = get_object_or_404(Clinic, id=clinic_id, is_active=True)
            _assert_clinic_access(profile, clinic)
            qs = qs.filter(clinic=clinic)
        elif profile.role != DoctorProfile.ROLE_SUPER_ADMIN and profile.clinics.exists():
            qs = qs.filter(clinic__in=profile.clinics.all())
        if profile.role == DoctorProfile.ROLE_DOCTOR:
            appt_scope = Appointment.objects.filter(clinic_id=clinic_id) if clinic_id else Appointment.objects.all()
            if appt_scope.exists():
                qs = qs.filter(
                    Q(appointments__doctor=profile) | Q(visits__appointment__doctor=profile)
                ).distinct()
        if q:
            qs = qs.filter(
                Q(full_name__icontains=q)
                | Q(patient_code__icontains=q)
                | Q(phone__icontains=q)
                | Q(guardian_name__icontains=q)
            )
        return Response({'patients': PatientSerializer(qs[:20], many=True).data})


class UploadPatientListAPIView(APIView):
    """Bulk import patients and schedule them onto a clinic queue from CSV text or rows."""

    def post(self, request):
        profile = _get_doctor_profile(request.user)
        clinic_id = request.data.get('clinic_id')
        clinic = get_object_or_404(Clinic, id=clinic_id, is_active=True)
        _assert_clinic_access(profile, clinic)

        date_str = request.data.get('date')
        target_date = datetime.strptime(date_str, '%Y-%m-%d').date() if date_str else date.today()
        category = request.data.get('category', Appointment.CATEGORY_TELE_CONSULT)
        csv_text = request.data.get('csv_text', '').strip()
        rows = request.data.get('rows', [])

        parsed_rows = []
        if csv_text:
            reader = csv.DictReader(io.StringIO(csv_text))
            for row in reader:
                parsed_rows.append(
                    {
                        'full_name': (row.get('full_name') or row.get('name') or '').strip(),
                        'age': int(row.get('age') or 6),
                        'gender': (row.get('gender') or 'Male').strip(),
                        'phone': (row.get('phone') or '9876543210').strip(),
                        'guardian_name': (row.get('guardian_name') or '').strip(),
                        'chief_complaint': (row.get('chief_complaint') or 'Follow-up evaluation').strip(),
                    }
                )
        elif isinstance(rows, list):
            parsed_rows = rows

        if not parsed_rows:
            return Response(
                {'detail': 'No valid patient rows provided.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        created_count = 0
        base_token = Appointment.objects.filter(clinic=clinic, scheduled_date=target_date).count()
        for idx, item in enumerate(parsed_rows, start=1):
            name = str(item.get('full_name', '')).strip()
            if not name:
                continue
            patient = Patient.objects.create(
                clinic=clinic,
                patient_code=_generate_patient_code(clinic),
                full_name=name,
                age=int(item.get('age') or 6),
                gender=item.get('gender', 'Male') if item.get('gender') in {'Male', 'Female', 'Other'} else 'Male',
                phone=str(item.get('phone') or '9876543210'),
                guardian_name=str(item.get('guardian_name') or ''),
            )
            hour = min(18, 10 + (base_token + idx) // 3)
            minute = ((base_token + idx) % 3) * 20
            Appointment.objects.create(
                clinic=clinic,
                doctor=profile,
                patient=patient,
                category=category,
                status=Appointment.STATUS_PENDING,
                scheduled_date=target_date,
                scheduled_time=time(hour=hour, minute=minute),
                token_number=base_token + idx,
                chief_complaint=str(item.get('chief_complaint') or 'Developmental Assessment'),
                meeting_link=(
                    f'https://tele.utagehealthcare.in/room/{clinic.clinic_code.lower()}-{base_token + idx}'
                    if category == Appointment.CATEGORY_TELE_CONSULT
                    else ''
                ),
            )
            created_count += 1

        return Response({'created_count': created_count}, status=status.HTTP_201_CREATED)


class ReportsSummaryAPIView(APIView):
    """Return clinic performance summary for the View Reports modal."""

    def get(self, request):
        profile = _get_doctor_profile(request.user)
        clinic_id = request.query_params.get('clinic_id')
        clinic = get_object_or_404(Clinic, id=clinic_id, is_active=True)
        _assert_clinic_access(profile, clinic)

        qs = _exclude_hidden_dates(
            clinic,
            Appointment.objects.filter(clinic=clinic),
            'scheduled_date',
        )
        patients_qs = Patient.objects.filter(clinic=clinic)
        if profile.role == DoctorProfile.ROLE_DOCTOR and Appointment.objects.filter(clinic=clinic).exists():
            qs = qs.filter(doctor=profile)
            patients_qs = patients_qs.filter(
                Q(appointments__doctor=profile) | Q(visits__appointment__doctor=profile)
            ).distinct()
        total = qs.exclude(status=Appointment.STATUS_CANCELLED).count()
        completed = qs.filter(
            status__in=[Appointment.STATUS_REVIEWED, Appointment.STATUS_COMPLETE]
        ).count()
        pending = qs.filter(
            status__in=[
                Appointment.STATUS_BOOKED,
                Appointment.STATUS_ARRIVED,
                Appointment.STATUS_ON_GOING,
                Appointment.STATUS_PENDING,
                Appointment.STATUS_IN_PROGRESS,
            ]
        ).count()

        by_category = [
            {
                'category': label,
                'key': key,
                'count': qs.filter(category=key)
                .exclude(status=Appointment.STATUS_CANCELLED)
                .count(),
            }
            for key, label in Appointment.CATEGORY_CHOICES
        ]

        return Response(
            {
                'clinic': ClinicSerializer(clinic).data,
                'totals': {
                    'total_appointments': total,
                    'completed': completed,
                    'pending': pending,
                    'registered_patients': patients_qs.count(),
                },
                'by_category': by_category,
            }
        )


class ClinicOverviewAPIView(APIView):
    """Return center-specific KPIs, Line/Bar/Status charts, and live highlights."""

    def get(self, request, clinic_id):
        profile = _get_doctor_profile(request.user)
        clinic = get_object_or_404(Clinic, id=clinic_id, is_active=True)
        _assert_clinic_access(profile, clinic)

        date_str = request.query_params.get('date')
        try:
            target_date = datetime.strptime(date_str, '%Y-%m-%d').date() if date_str else date.today()
        except ValueError:
            target_date = date.today()

        appts_all = _exclude_hidden_dates(
            clinic,
            Appointment.objects.filter(clinic=clinic).select_related('patient', 'clinic', 'doctor'),
            'scheduled_date',
        )
        visits_qs = _exclude_hidden_dates(
            clinic,
            PatientVisit.objects.filter(clinic=clinic),
            'visit_date',
        )
        if profile.role == DoctorProfile.ROLE_DOCTOR and Appointment.objects.filter(clinic=clinic).exists():
            appts_all = appts_all.filter(doctor=profile)
            visits_qs = visits_qs.filter(appointment__doctor=profile)
            doc_patient_ids = set(appts_all.values_list('patient_id', flat=True)) | set(
                visits_qs.values_list('patient_id', flat=True)
            )
            patients_qs = Patient.objects.filter(clinic=clinic, id__in=doc_patient_ids)
            bills_qs = _exclude_hidden_dates(
                clinic,
                PatientBill.objects.filter(clinic=clinic, patient_id__in=doc_patient_ids).select_related('patient'),
                'bill_date',
            )
            reminders_qs = _exclude_hidden_dates(
                clinic,
                PaymentReminder.objects.filter(patient__clinic=clinic, patient_id__in=doc_patient_ids).select_related('patient'),
                'due_date',
            )
        else:
            patients_qs = Patient.objects.filter(clinic=clinic)
            bills_qs = _exclude_hidden_dates(
                clinic,
                PatientBill.objects.filter(clinic=clinic).select_related('patient'),
                'bill_date',
            )
            reminders_qs = _exclude_hidden_dates(
                clinic,
                PaymentReminder.objects.filter(patient__clinic=clinic).select_related('patient'),
                'due_date',
            )
        appts_today = appts_all.filter(scheduled_date=target_date)

        pending_statuses = [
            Appointment.STATUS_BOOKED,
            Appointment.STATUS_ARRIVED,
            Appointment.STATUS_ON_GOING,
            Appointment.STATUS_PENDING,
            Appointment.STATUS_IN_PROGRESS,
        ]
        completed_statuses = [
            Appointment.STATUS_REVIEWED,
            Appointment.STATUS_COMPLETE,
        ]

        today_total = appts_today.exclude(status=Appointment.STATUS_CANCELLED).count()
        today_pending = appts_today.filter(status__in=pending_statuses).count()
        today_complete = appts_today.filter(status__in=completed_statuses).count()

        total_billed = sum(float(b.net_amount) for b in bills_qs)
        total_paid = sum(float(b.paid_amount) for b in bills_qs)
        total_due = sum(max(0.0, float(b.net_amount) - float(b.paid_amount)) for b in bills_qs)
        today_paid = sum(float(b.paid_amount) for b in bills_qs if b.bill_date == target_date)

        # Monthly Revenue Trend (Line Chart)
        monthly_buckets = defaultdict(lambda: {'billed': 0.0, 'paid': 0.0, 'due': 0.0, 'sort_key': ''})
        for b in sorted(bills_qs, key=lambda x: x.bill_date):
            key = b.bill_date.strftime('%b %y')
            monthly_buckets[key]['sort_key'] = b.bill_date.strftime('%Y-%m')
            monthly_buckets[key]['billed'] += float(b.net_amount)
            monthly_buckets[key]['paid'] += float(b.paid_amount)
            monthly_buckets[key]['due'] += max(0.0, float(b.net_amount) - float(b.paid_amount))

        line_series = [
            {
                'label': k,
                'billed': round(v['billed'], 2),
                'paid': round(v['paid'], 2),
                'due': round(v['due'], 2),
            }
            for k, v in sorted(monthly_buckets.items(), key=lambda kv: kv[1]['sort_key'])
        ]

        # Service Revenue Breakdown (Bar Chart)
        service_buckets = defaultdict(lambda: {'billed': 0.0, 'paid': 0.0, 'due': 0.0, 'count': 0})
        for b in bills_qs:
            service_buckets[b.service_name]['billed'] += float(b.net_amount)
            service_buckets[b.service_name]['paid'] += float(b.paid_amount)
            service_buckets[b.service_name]['due'] += max(0.0, float(b.net_amount) - float(b.paid_amount))
            service_buckets[b.service_name]['count'] += 1

        bar_series = [
            {
                'service': svc,
                'billed': round(vals['billed'], 2),
                'paid': round(vals['paid'], 2),
                'due': round(vals['due'], 2),
                'count': vals['count'],
            }
            for svc, vals in sorted(service_buckets.items(), key=lambda kv: -kv[1]['billed'])
        ][:6]

        # Status breakdown for today's queue
        status_breakdown = [
            {'label': 'Booked', 'key': 'booked', 'color': '#2563eb', 'count': appts_today.filter(status__in=[Appointment.STATUS_BOOKED, Appointment.STATUS_PENDING]).count()},
            {'label': 'Arrived', 'key': 'arrived', 'color': '#7c3aed', 'count': appts_today.filter(status=Appointment.STATUS_ARRIVED).count()},
            {'label': 'On-Going', 'key': 'on_going', 'color': '#0284c7', 'count': appts_today.filter(status__in=[Appointment.STATUS_ON_GOING, Appointment.STATUS_IN_PROGRESS]).count()},
            {'label': 'Reviewed', 'key': 'reviewed', 'color': '#059669', 'count': appts_today.filter(status__in=completed_statuses).count()},
            {'label': 'Cancelled', 'key': 'cancelled', 'color': '#dc2626', 'count': appts_today.filter(status=Appointment.STATUS_CANCELLED).count()},
        ]

        category_breakdown = [
            {
                'label': label,
                'key': key,
                'count': appts_today.filter(category=key).exclude(status=Appointment.STATUS_CANCELLED).count(),
            }
            for key, label in Appointment.CATEGORY_CHOICES
        ]

        # Top pending accounts for this center
        due_by_patient = defaultdict(float)
        for b in bills_qs:
            rem = max(0.0, float(b.net_amount) - float(b.paid_amount))
            if rem > 0.01:
                due_by_patient[b.patient_id] += rem

        pending_accounts = []
        if due_by_patient:
            top_patient_ids = sorted(due_by_patient.keys(), key=lambda pid: -due_by_patient[pid])[:5]
            patient_map = {p.id: p for p in patients_qs.filter(id__in=top_patient_ids)}
            for pid in top_patient_ids:
                p = patient_map.get(pid)
                if not p:
                    continue
                rem_obj = reminders_qs.filter(patient=p).first()
                pending_accounts.append(
                    {
                        'patient_id': p.id,
                        'patient_code': p.patient_code,
                        'full_name': p.full_name,
                        'phone': p.phone,
                        'total_due': round(due_by_patient[pid], 2),
                        'reminder_title': rem_obj.title if rem_obj else 'Balance Follow-up',
                    }
                )

        priority_queue = AppointmentSerializer(
            appts_today.exclude(status=Appointment.STATUS_CANCELLED)[:5],
            many=True,
        ).data

        return Response(
            {
                'clinic': ClinicSerializer(clinic).data,
                'doctor_code': profile.doctor_code,
                'date': target_date.isoformat(),
                'kpis': {
                    'registered_patients': patients_qs.count(),
                    'today_total': today_total,
                    'today_pending': today_pending,
                    'today_complete': today_complete,
                    'total_billed': round(total_billed, 2),
                    'total_paid': round(total_paid, 2),
                    'total_due': round(total_due, 2),
                    'today_paid': round(today_paid, 2),
                    'total_visits_recorded': visits_qs.count(),
                    'active_reminders': reminders_qs.count(),
                },
                'charts': {
                    'line_series': line_series,
                    'bar_series': bar_series,
                    'status_breakdown': status_breakdown,
                    'category_breakdown': category_breakdown,
                },
                'priority_queue': priority_queue,
                'pending_accounts': pending_accounts,
            },
            status=status.HTTP_200_OK,
        )


def _build_hidden_ranges_payload(clinic):
    ranges = list(HiddenDateRange.objects.filter(clinic=clinic))
    items = []
    for r in ranges:
        hidden_appts = Appointment.objects.filter(
            clinic=clinic,
            scheduled_date__range=(r.from_date, r.to_date),
        ).count()
        hidden_bills = PatientBill.objects.filter(
            clinic=clinic,
            bill_date__range=(r.from_date, r.to_date),
        ).count()
        hidden_visits = PatientVisit.objects.filter(
            clinic=clinic,
            visit_date__range=(r.from_date, r.to_date),
        ).count()
        serialized = HiddenDateRangeSerializer(r).data
        serialized['affected'] = {
            'appointments': hidden_appts,
            'bills': hidden_bills,
            'visits': hidden_visits,
        }
        items.append(serialized)
    return {
        'clinic': ClinicSerializer(clinic).data,
        'active_count': sum(1 for r in ranges if r.is_active),
        'ranges': items,
    }


class ClinicHiddenRangeListCreateAPIView(APIView):
    """List or create hidden date ranges for a clinic center."""

    def get(self, request, clinic_id):
        profile = _get_doctor_profile(request.user)
        clinic = get_object_or_404(Clinic, id=clinic_id, is_active=True)
        _assert_clinic_access(profile, clinic)
        payload = _build_hidden_ranges_payload(clinic)

        from_str = str(request.query_params.get('from_date', '')).strip()
        to_str = str(request.query_params.get('to_date', '')).strip()
        if from_str and to_str:
            try:
                f_date = datetime.strptime(from_str, '%Y-%m-%d').date()
                t_date = datetime.strptime(to_str, '%Y-%m-%d').date()
                if f_date <= t_date:
                    appts_qs = Appointment.objects.filter(
                        clinic=clinic,
                        scheduled_date__range=(f_date, t_date),
                    ).select_related('patient').order_by('-scheduled_date', '-id')
                    bills_qs = PatientBill.objects.filter(
                        clinic=clinic,
                        bill_date__range=(f_date, t_date),
                    )
                    visits_qs = PatientVisit.objects.filter(
                        clinic=clinic,
                        visit_date__range=(f_date, t_date),
                    )
                    if profile.role == DoctorProfile.ROLE_DOCTOR:
                        appts_qs = appts_qs.filter(doctor=profile)
                        visits_qs = visits_qs.filter(appointment__doctor=profile)
                        doc_patient_ids = set(
                            Appointment.objects.filter(clinic=clinic, doctor=profile).values_list('patient_id', flat=True)
                        )
                        bills_qs = bills_qs.filter(patient_id__in=doc_patient_ids)
                    payload['range_preview'] = {
                        'from_date': f_date.isoformat(),
                        'to_date': t_date.isoformat(),
                        'appointments': appts_qs.count(),
                        'bills': bills_qs.count(),
                        'visits': visits_qs.count(),
                        'sample_appointments': [
                            {
                                'id': a.id,
                                'patient_code': a.patient.patient_code,
                                'patient_name': a.patient.full_name,
                                'patient_phone': a.patient.phone,
                                'scheduled_date': a.scheduled_date.isoformat(),
                                'scheduled_time': a.scheduled_time.strftime('%H:%M') if a.scheduled_time else '',
                                'category': a.get_category_display(),
                                'status': a.get_status_display(),
                                'purpose': a.chief_complaint or 'Consultation',
                            }
                            for a in appts_qs[:50]
                        ],
                    }
            except ValueError:
                pass

        return Response(payload, status=status.HTTP_200_OK)

    def post(self, request, clinic_id):
        profile = _get_doctor_profile(request.user)
        clinic = get_object_or_404(Clinic, id=clinic_id, is_active=True)
        _assert_clinic_access(profile, clinic)
        from_str = str(request.data.get('from_date', '')).strip()
        to_str = str(request.data.get('to_date', '')).strip()
        try:
            from_date = datetime.strptime(from_str, '%Y-%m-%d').date()
            to_date = datetime.strptime(to_str, '%Y-%m-%d').date()
        except ValueError:
            return Response(
                {'detail': 'Valid from_date and to_date (YYYY-MM-DD) are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if from_date > to_date:
            return Response(
                {'detail': 'From Date cannot be after To Date.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        HiddenDateRange.objects.create(
            clinic=clinic,
            from_date=from_date,
            to_date=to_date,
            reason=str(request.data.get('reason', '')).strip(),
            is_active=True,
            created_by=request.user,
        )
        return Response(_build_hidden_ranges_payload(clinic), status=status.HTTP_201_CREATED)


class ClinicHiddenRangeDetailAPIView(APIView):
    """Toggle active visibility or delete a hidden date range for a clinic."""

    def patch(self, request, clinic_id, range_id):
        profile = _get_doctor_profile(request.user)
        clinic = get_object_or_404(Clinic, id=clinic_id, is_active=True)
        _assert_clinic_access(profile, clinic)
        rng = get_object_or_404(HiddenDateRange, id=range_id, clinic=clinic)
        if 'is_active' in request.data:
            rng.is_active = bool(request.data['is_active'])
        if 'reason' in request.data:
            rng.reason = str(request.data['reason']).strip()
        rng.save()
        return Response(_build_hidden_ranges_payload(clinic), status=status.HTTP_200_OK)

    def delete(self, request, clinic_id, range_id):
        profile = _get_doctor_profile(request.user)
        clinic = get_object_or_404(Clinic, id=clinic_id, is_active=True)
        _assert_clinic_access(profile, clinic)
        rng = get_object_or_404(HiddenDateRange, id=range_id, clinic=clinic)
        rng.delete()
        return Response(_build_hidden_ranges_payload(clinic), status=status.HTTP_200_OK)


def _serialize_center_admin(profile):
    clinic = profile.clinics.filter(is_active=True).order_by('display_order', 'id').first()
    return {
        'id': profile.user.id,
        'profile_id': profile.id,
        'username': profile.user.username,
        'full_name': profile.user.get_full_name() or profile.user.username,
        'email': profile.user.email,
        'phone': profile.phone,
        'doctor_code': profile.doctor_code,
        'department': profile.department,
        'specialization': profile.specialization,
        'permissions': profile.permissions or {},
        'notes': profile.notes,
        'role': profile.role,
        'is_active': profile.user.is_active,
        'clinic': ClinicSerializer(clinic).data if clinic else None,
    }


class CenterAdminListCreateAPIView(APIView):
    """Super Admin endpoint to list and create center-wise admin accounts."""

    def get(self, request):
        caller = _get_doctor_profile(request.user)
        if caller.role != DoctorProfile.ROLE_SUPER_ADMIN:
            return Response(
                {'detail': 'Only Super Admin can manage center admins.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        profiles = (
            DoctorProfile.objects.select_related('user')
            .prefetch_related('clinics')
            .filter(role=DoctorProfile.ROLE_CENTER_ADMIN)
            .order_by('id')
        )
        return Response({'admins': [_serialize_center_admin(p) for p in profiles]})

    def post(self, request):
        caller = _get_doctor_profile(request.user)
        clinic_id = request.data.get('clinic_id')
        if caller.role != DoctorProfile.ROLE_SUPER_ADMIN:
            if not clinic_id or not caller.clinics.filter(id=clinic_id).exists():
                return Response(
                    {'detail': 'You can only add doctors to your assigned center.'},
                    status=status.HTTP_403_FORBIDDEN,
                )

        username = str(request.data.get('username', '')).strip()
        password = str(request.data.get('password', '')).strip()
        full_name = str(request.data.get('full_name', '')).strip()
        email = str(request.data.get('email', '')).strip()

        if not username or not password or not clinic_id:
            return Response(
                {'detail': 'username, password, and clinic_id are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if User.objects.filter(username__iexact=username).exists():
            return Response(
                {'detail': f'Username "{username}" already exists.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        clinic = get_object_or_404(Clinic, id=clinic_id, is_active=True)
        _assert_clinic_access(caller, clinic)
        requested_role = str(request.data.get('role', '')).strip()
        target_role = (
            DoctorProfile.ROLE_DOCTOR
            if requested_role == DoctorProfile.ROLE_DOCTOR
            else DoctorProfile.ROLE_CENTER_ADMIN
        )
        if (
            target_role == DoctorProfile.ROLE_CENTER_ADMIN
            and DoctorProfile.objects.filter(role=DoctorProfile.ROLE_CENTER_ADMIN, clinics=clinic).exists()
        ):
            return Response(
                {'detail': f'Only 1 admin is allowed per center. {clinic.name} already has an assigned admin.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        parts = full_name.split(' ', 1) if full_name else [username]
        first_name = parts[0]
        last_name = parts[1] if len(parts) > 1 else ''

        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
            is_active=True,
        )
        code = f'CTR{clinic.id:02d}{user.id:02d}'
        department = str(request.data.get('department', '')).strip() or 'Child Development'
        specialization = str(request.data.get('specialization', '')).strip() or f'{department} Specialist'
        phone = str(request.data.get('phone', '')).strip()
        perms = request.data.get('permissions')
        notes = str(request.data.get('notes', '')).strip()

        profile = DoctorProfile.objects.create(
            user=user,
            role=target_role,
            doctor_code=code,
            department=department,
            specialization=specialization,
            phone=phone,
            permissions=perms if isinstance(perms, dict) else {},
            notes=notes,
        )
        profile.clinics.add(clinic)
        return Response(_serialize_center_admin(profile), status=status.HTTP_201_CREATED)


class CenterAdminDetailAPIView(APIView):
    """Super Admin endpoint to update a center admin's clinic, status, or password."""

    def patch(self, request, user_id):
        caller = _get_doctor_profile(request.user)
        if caller.role != DoctorProfile.ROLE_SUPER_ADMIN:
            return Response(
                {'detail': 'Only Super Admin can update center admins.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        target_user = get_object_or_404(User, id=user_id)
        profile = _get_doctor_profile(target_user)

        if 'clinic_id' in request.data and request.data['clinic_id']:
            clinic = get_object_or_404(Clinic, id=request.data['clinic_id'], is_active=True)
            if (
                profile.role == DoctorProfile.ROLE_CENTER_ADMIN
                and DoctorProfile.objects.filter(role=DoctorProfile.ROLE_CENTER_ADMIN, clinics=clinic)
                .exclude(id=profile.id)
                .exists()
            ):
                return Response(
                    {'detail': f'Only 1 admin is allowed per center. {clinic.name} already has an assigned admin.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            profile.clinics.set([clinic])
            profile.specialization = f'{clinic.city or clinic.name} Center Admin'
            profile.save()

        if 'full_name' in request.data:
            full_name = str(request.data['full_name']).strip()
            parts = full_name.split(' ', 1) if full_name else [target_user.username]
            target_user.first_name = parts[0]
            target_user.last_name = parts[1] if len(parts) > 1 else ''

        if 'email' in request.data:
            target_user.email = str(request.data['email']).strip()

        if 'is_active' in request.data:
            target_user.is_active = bool(request.data['is_active'])

        if 'password' in request.data and str(request.data['password']).strip():
            target_user.set_password(str(request.data['password']).strip())

        target_user.save()
        return Response(_serialize_center_admin(profile), status=status.HTTP_200_OK)


class DoctorListAPIView(APIView):
    """List doctors for Super Admin (all centers) or Center Admin (their assigned center)."""

    def get(self, request):
        caller = _get_doctor_profile(request.user)
        if caller.role not in (DoctorProfile.ROLE_SUPER_ADMIN, DoctorProfile.ROLE_CENTER_ADMIN):
            return Response(
                {'detail': 'Only Super Admin or Center Admin can view doctors.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        qs = (
            DoctorProfile.objects.select_related('user')
            .prefetch_related('clinics')
            .filter(role=DoctorProfile.ROLE_DOCTOR)
            .order_by('id')
        )
        clinic_id = request.query_params.get('clinic_id')
        if clinic_id:
            clinic = get_object_or_404(Clinic, id=clinic_id, is_active=True)
            _assert_clinic_access(caller, clinic)
            qs = qs.filter(clinics=clinic)
        elif caller.role == DoctorProfile.ROLE_CENTER_ADMIN and caller.clinics.exists():
            qs = qs.filter(clinics__in=caller.clinics.all()).distinct()

        return Response({'doctors': [_serialize_center_admin(p) for p in qs]})


class DoctorDetailAPIView(APIView):
    """Update a doctor's profile, assigned center, active status, or permissions."""

    def patch(self, request, user_id):
        caller = _get_doctor_profile(request.user)
        if caller.role not in (DoctorProfile.ROLE_SUPER_ADMIN, DoctorProfile.ROLE_CENTER_ADMIN):
            return Response(
                {'detail': 'Only Super Admin or Center Admin can edit doctors.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        target_user = get_object_or_404(User, id=user_id)
        profile = _get_doctor_profile(target_user)
        if profile.role != DoctorProfile.ROLE_DOCTOR:
            return Response(
                {'detail': 'Target account is not a doctor.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if caller.role == DoctorProfile.ROLE_CENTER_ADMIN and caller.clinics.exists():
            if not profile.clinics.filter(id__in=caller.clinics.values_list('id', flat=True)).exists():
                raise PermissionDenied('You can only edit doctors assigned to your center.')

        if 'clinic_id' in request.data and request.data['clinic_id']:
            clinic = get_object_or_404(Clinic, id=request.data['clinic_id'], is_active=True)
            _assert_clinic_access(caller, clinic)
            profile.clinics.set([clinic])

        if 'department' in request.data:
            profile.department = str(request.data['department']).strip() or profile.department
        if 'specialization' in request.data:
            profile.specialization = str(request.data['specialization']).strip() or profile.specialization
        if 'phone' in request.data:
            profile.phone = str(request.data['phone']).strip()
        if 'notes' in request.data:
            profile.notes = str(request.data['notes']).strip()
        if 'permissions' in request.data and isinstance(request.data['permissions'], dict):
            profile.permissions = request.data['permissions']
        profile.save()

        if 'full_name' in request.data:
            full_name = str(request.data['full_name']).strip()
            parts = full_name.split(' ', 1) if full_name else [target_user.username]
            target_user.first_name = parts[0]
            target_user.last_name = parts[1] if len(parts) > 1 else ''
        if 'email' in request.data:
            target_user.email = str(request.data['email']).strip()
        if 'is_active' in request.data:
            target_user.is_active = bool(request.data['is_active'])
        if 'password' in request.data and str(request.data['password']).strip():
            target_user.set_password(str(request.data['password']).strip())
        target_user.save()

        return Response(_serialize_center_admin(profile), status=status.HTTP_200_OK)


def _templates_dir():
    custom = os.environ.get('UTAGE_TEMPLATES_DIR', '').strip()
    if custom:
        return Path(custom)
    return Path(settings.BASE_DIR).parent / 'Utage Child Care'


def _infer_template_category(name):
    low = name.lower()
    if 'psy' in low or 'cars' in low or 'dst' in low:
        return 'Psychology'
    if 'ot' in low:
        return 'Occupational Therapy'
    if 'speech' in low:
        return 'Speech Therapy'
    if 'pt' in low:
        return 'Physiotherapy'
    if 'rmti' in low:
        return 'RMTI'
    if 'oae' in low:
        return 'Audiology (OAE)'
    if 'genetic' in low:
        return 'Genetics'
    if 'e i' in low or 'early' in low:
        return 'Early Intervention'
    return 'Clinical Format'


def _extract_docx_lines(path):
    ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    lines = []
    try:
        with zipfile.ZipFile(path) as zf:
            xml_bytes = zf.read('word/document.xml')
        root = ET.fromstring(xml_bytes)
        for para in root.findall('.//w:p', ns):
            text = ''.join(t.text or '' for t in para.findall('.//w:t', ns)).strip()
            if text:
                lines.append(text)
    except Exception:
        return []
    return lines


class FormatTemplateListAPIView(APIView):
    """List clinical .docx format templates from the Utage Child Care folder."""

    def get(self, request):
        _get_doctor_profile(request.user)

        folder = _templates_dir()
        templates = []
        if folder.exists():
            for file_path in sorted(folder.glob('*.docx'), key=lambda p: p.name.lower()):
                clean_title = re.sub(r'^\d+-', '', file_path.stem).strip()
                lines = _extract_docx_lines(file_path)
                seen_labels = set()
                fields = []
                for idx, line in enumerate(lines):
                    label = line.strip()
                    if not label or label.lower() in seen_labels:
                        continue
                    seen_labels.add(label.lower())
                    fields.append(
                        {
                            'id': f'f_{idx}',
                            'label': label,
                            'enabled': True,
                        }
                    )
                templates.append(
                    {
                        'filename': file_path.name,
                        'title': clean_title,
                        'category': _infer_template_category(clean_title),
                        'size_bytes': file_path.stat().st_size,
                        'line_count': len(lines),
                        'preview_lines': lines,
                        'fields': fields,
                    }
                )
        return Response({'templates': templates})


class FormatTemplateDownloadAPIView(APIView):
    """Download a .docx clinical format template."""

    def get(self, request, filename):
        _get_doctor_profile(request.user)

        folder = _templates_dir().resolve()
        target = (folder / Path(filename).name).resolve()
        if target.parent != folder or not target.exists() or target.suffix.lower() != '.docx':
            return Response({'detail': 'Template not found.'}, status=status.HTTP_404_NOT_FOUND)

        return FileResponse(
            open(target, 'rb'),
            as_attachment=True,
            filename=target.name,
            content_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        )


def _serialize_form_assignment(assignment):
    return {
        'id': assignment.id,
        'doctor_id': assignment.doctor.id,
        'doctor_name': assignment.doctor.user.get_full_name() or assignment.doctor.user.username,
        'doctor_username': assignment.doctor.user.username,
        'doctor_code': assignment.doctor.doctor_code,
        'template_filename': assignment.template_filename,
        'template_title': assignment.template_title,
        'is_active': assignment.is_active,
        'field_config': assignment.field_config or [],
        'updated_at': assignment.updated_at.isoformat() if assignment.updated_at else None,
    }


class DoctorFormAssignmentListCreateAPIView(APIView):
    """List or save per-doctor clinical format assignments with field on/off toggles."""

    def get(self, request):
        caller = _get_doctor_profile(request.user)
        if caller.role != DoctorProfile.ROLE_SUPER_ADMIN:
            return Response(
                {'detail': 'Only Super Admin can manage form assignments.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        doctors = []
        for prof in DoctorProfile.objects.select_related('user').prefetch_related('clinics').order_by('id'):
            first_clinic = prof.clinics.filter(is_active=True).order_by('display_order', 'id').first()
            doctors.append(
                {
                    'id': prof.id,
                    'username': prof.user.username,
                    'full_name': prof.user.get_full_name() or prof.user.username,
                    'doctor_code': prof.doctor_code,
                    'role': prof.role,
                    'clinic_name': first_clinic.name if first_clinic else 'All Centers',
                }
            )

        qs = DoctorFormAssignment.objects.select_related('doctor__user').all()
        doctor_id = request.query_params.get('doctor_id')
        if doctor_id:
            qs = qs.filter(doctor_id=doctor_id)

        return Response(
            {
                'doctors': doctors,
                'assignments': [_serialize_form_assignment(a) for a in qs],
            }
        )

    def post(self, request):
        caller = _get_doctor_profile(request.user)
        if caller.role != DoctorProfile.ROLE_SUPER_ADMIN:
            return Response(
                {'detail': 'Only Super Admin can assign forms.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        doctor_id = request.data.get('doctor_id')
        template_filename = str(request.data.get('template_filename', '')).strip()
        template_title = str(request.data.get('template_title', '')).strip()
        is_active = bool(request.data.get('is_active', True))
        field_config = request.data.get('field_config', [])

        if not doctor_id or not template_filename:
            return Response(
                {'detail': 'doctor_id and template_filename are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        doctor = get_object_or_404(DoctorProfile, id=doctor_id)
        assignment, _ = DoctorFormAssignment.objects.update_or_create(
            doctor=doctor,
            template_filename=template_filename,
            defaults={
                'template_title': template_title or template_filename,
                'is_active': is_active,
                'field_config': field_config if isinstance(field_config, list) else [],
            },
        )
        return Response(_serialize_form_assignment(assignment), status=status.HTTP_200_OK)


class DoctorFormAssignmentDetailAPIView(APIView):
    """Remove a form assignment from a doctor."""

    def delete(self, request, assignment_id):
        caller = _get_doctor_profile(request.user)
        if caller.role != DoctorProfile.ROLE_SUPER_ADMIN:
            return Response(
                {'detail': 'Only Super Admin can remove form assignments.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        assignment = get_object_or_404(DoctorFormAssignment, id=assignment_id)
        assignment.delete()
        return Response({'deleted': True}, status=status.HTTP_200_OK)
