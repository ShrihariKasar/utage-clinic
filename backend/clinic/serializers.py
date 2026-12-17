from datetime import date

from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken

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


def serialize_user_payload(user):
    """Build consistent user + role + assigned clinic payload for login and /me/."""
    profile = getattr(user, 'doctor_profile', None)
    role = profile.role if profile else DoctorProfile.ROLE_CENTER_ADMIN
    assigned_clinic = None
    if profile and role in (DoctorProfile.ROLE_CENTER_ADMIN, DoctorProfile.ROLE_DOCTOR):
        first_clinic = (
            profile.clinics.filter(is_active=True)
            .order_by('display_order', 'id')
            .first()
        )
        if first_clinic:
            assigned_clinic = ClinicSerializer(first_clinic).data
    assigned_forms = []
    if profile:
        assigned_forms = [
            {
                'id': fa.id,
                'template_filename': fa.template_filename,
                'template_title': fa.template_title,
                'field_config': fa.field_config or [],
            }
            for fa in DoctorFormAssignment.objects.filter(doctor=profile, is_active=True).order_by('id')
        ]
    return {
        'id': user.id,
        'username': user.username,
        'full_name': user.get_full_name() or user.username,
        'email': user.email,
        'doctor_code': profile.doctor_code if profile else 'HPL6338',
        'department': profile.department if profile else 'Child Development',
        'specialization': (
            profile.specialization if profile else 'Child Development Specialist'
        ),
        'permissions': (profile.permissions if profile and profile.permissions else {}),
        'assigned_forms': assigned_forms,
        'role': role,
        'assigned_clinic': assigned_clinic,
    }


class LoginSerializer(serializers.Serializer):
    """Validates doctor/admin credentials (username or email) and issues JWT tokens."""

    username = serializers.CharField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        identifier = attrs.get('username', '').strip()
        password = attrs.get('password', '')

        # Allow login via either username or email
        lookup_username = identifier
        if '@' in identifier:
            matched = User.objects.filter(email__iexact=identifier).first()
            if matched:
                lookup_username = matched.username

        user = authenticate(username=lookup_username, password=password)
        if not user:
            raise serializers.ValidationError('Invalid username/email or password.')
        if not user.is_active:
            raise serializers.ValidationError('This account is inactive.')

        refresh = RefreshToken.for_user(user)
        return {
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'user': serialize_user_payload(user),
        }


class ClinicSerializer(serializers.ModelSerializer):
    """Serializes clinic branch details for the Select your Clinic screen."""

    patient_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Clinic
        fields = [
            'id',
            'name',
            'address',
            'city',
            'clinic_code',
            'display_order',
            'patient_count',
        ]


class PatientSerializer(serializers.ModelSerializer):
    """Serializes patient demographic details."""

    class Meta:
        model = Patient
        fields = [
            'id',
            'clinic',
            'patient_code',
            'salutation',
            'full_name',
            'age',
            'age_unit',
            'date_of_birth',
            'gender',
            'phone',
            'preferred_language',
            'city',
            'address',
            'pin_code',
            'guardian_name',
            'blood_group',
            'email',
            'tags',
            'created_at',
        ]
        read_only_fields = ['id', 'patient_code', 'created_at']


class AppointmentSerializer(serializers.ModelSerializer):
    """Serializes appointments, consults, and tele-consults with flat patient info."""

    patient_name = serializers.CharField(source='patient.full_name', read_only=True)
    patient_code = serializers.CharField(source='patient.patient_code', read_only=True)
    patient_age = serializers.IntegerField(source='patient.age', read_only=True)
    patient_gender = serializers.CharField(source='patient.gender', read_only=True)
    patient_phone = serializers.CharField(source='patient.phone', read_only=True)
    guardian_name = serializers.CharField(source='patient.guardian_name', read_only=True)
    visits_count = serializers.IntegerField(source='patient.total_visits', read_only=True)
    recent_visit = serializers.SerializerMethodField()
    wait_display = serializers.SerializerMethodField()
    purpose_display = serializers.SerializerMethodField()
    clinic_name = serializers.CharField(source='clinic.name', read_only=True)
    doctor_name = serializers.SerializerMethodField()
    doctor_code = serializers.CharField(source='doctor.doctor_code', read_only=True)
    category_label = serializers.CharField(source='get_category_display', read_only=True)
    status_label = serializers.CharField(source='get_status_display', read_only=True)
    patient_email = serializers.EmailField(source='patient.email', read_only=True)
    share_history = serializers.SerializerMethodField()

    class Meta:
        model = Appointment
        fields = [
            'id',
            'clinic',
            'clinic_name',
            'doctor',
            'doctor_name',
            'doctor_code',
            'patient',
            'patient_name',
            'patient_code',
            'patient_age',
            'patient_gender',
            'patient_phone',
            'patient_email',
            'guardian_name',
            'visits_count',
            'recent_visit',
            'wait_minutes',
            'wait_display',
            'purpose',
            'purpose_display',
            'category',
            'category_label',
            'status',
            'status_label',
            'scheduled_date',
            'scheduled_time',
            'token_number',
            'chief_complaint',
            'notes',
            'transcript',
            'ai_summary',
            'meeting_link',
            'share_history',
            'created_at',
        ]

    def get_doctor_name(self, obj):
        if not obj.doctor or not obj.doctor.user:
            return 'Dr. Rajesh Utage'
        return obj.doctor.user.get_full_name() or obj.doctor.user.username

    def get_recent_visit(self, obj):
        last_date = obj.patient.last_visit_date
        if not last_date:
            return '--'
        days = (date.today() - last_date).days
        if days <= 0:
            return 'Today'
        if days == 1:
            return '1 day ago'
        return f'{days} days ago'

    def get_wait_display(self, obj):
        mins = obj.wait_minutes or 0
        if mins <= 0:
            return '--'
        hours, rem = divmod(mins, 60)
        if hours and rem:
            return f'{hours}h {rem}m'
        if hours:
            return f'{hours}h'
        return f'{rem}m'

    def get_purpose_display(self, obj):
        return obj.purpose or obj.chief_complaint or 'General Consultation'

    def get_share_history(self, obj):
        return SessionShareLogSerializer(obj.share_logs.all()[:10], many=True).data


class HiddenDateRangeSerializer(serializers.ModelSerializer):
    """Serializes clinic hidden date-range rules."""

    clinic_name = serializers.CharField(source='clinic.name', read_only=True)

    class Meta:
        model = HiddenDateRange
        fields = [
            'id',
            'clinic',
            'clinic_name',
            'from_date',
            'to_date',
            'reason',
            'is_active',
            'created_at',
        ]
        read_only_fields = ['id', 'clinic', 'created_at']


class SessionShareLogSerializer(serializers.ModelSerializer):
    """Serializes consultation summary delivery logs."""

    recipient_label = serializers.CharField(source='get_recipient_type_display', read_only=True)

    class Meta:
        model = SessionShareLog
        fields = [
            'id',
            'appointment',
            'patient',
            'recipient_type',
            'recipient_label',
            'recipient_name',
            'recipient_phone',
            'recipient_email',
            'channel',
            'language',
            'message_body',
            'sent_at',
        ]


class PatientVisitSerializer(serializers.ModelSerializer):
    """Serializes clinical visit sheets for the Visit Pad Past Visits view."""

    class Meta:
        model = PatientVisit
        fields = [
            'id',
            'patient',
            'clinic',
            'appointment',
            'doctor_name',
            'visit_date',
            'visit_number',
            'chief_complaints',
            'diagnosis',
            'prescriptions',
            'advice',
            'referred_to',
            'tests_requested',
            'next_visit_date',
            'form_responses',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']


class PatientBillSerializer(serializers.ModelSerializer):
    """Serializes patient bills, payments, and balance due."""

    balance_due = serializers.SerializerMethodField()

    class Meta:
        model = PatientBill
        fields = [
            'id',
            'patient',
            'clinic',
            'bill_number',
            'service_name',
            'unit_price',
            'discount',
            'net_amount',
            'paid_amount',
            'balance_due',
            'bill_date',
            'status',
            'notes',
            'created_at',
        ]

    def get_balance_due(self, obj):
        return round(max(0.0, float(obj.net_amount) - float(obj.paid_amount)), 2)


class PaymentReminderSerializer(serializers.ModelSerializer):
    """Serializes patient payment and follow-up reminders."""

    class Meta:
        model = PaymentReminder
        fields = [
            'id',
            'patient',
            'title',
            'due_date',
            'amount',
            'channel',
            'status',
            'created_at',
        ]


class CreateAppointmentSerializer(serializers.Serializer):
    """Creates an appointment/consult and optionally registers a new patient."""

    clinic_id = serializers.IntegerField()
    patient_id = serializers.IntegerField(required=False, allow_null=True)
    salutation = serializers.CharField(required=False, allow_blank=True)
    full_name = serializers.CharField(required=False, allow_blank=True)
    age = serializers.IntegerField(required=False, default=6, min_value=0, max_value=120)
    age_unit = serializers.CharField(required=False, default='Years')
    date_of_birth = serializers.DateField(required=False, allow_null=True)
    gender = serializers.ChoiceField(
        choices=['Male', 'Female', 'Other'],
        required=False,
        default='Male',
    )
    phone = serializers.CharField(required=False, allow_blank=True)
    preferred_language = serializers.CharField(required=False, default='English')
    city = serializers.CharField(required=False, allow_blank=True)
    address = serializers.CharField(required=False, allow_blank=True)
    pin_code = serializers.CharField(required=False, allow_blank=True)
    guardian_name = serializers.CharField(required=False, allow_blank=True)
    blood_group = serializers.CharField(required=False, allow_blank=True)
    email = serializers.EmailField(required=False, allow_blank=True)
    category = serializers.ChoiceField(
        choices=Appointment.CATEGORY_CHOICES,
        default=Appointment.CATEGORY_TELE_CONSULT,
    )
    scheduled_date = serializers.DateField()
    scheduled_time = serializers.TimeField()
    purpose = serializers.CharField(required=False, allow_blank=True)
    chief_complaint = serializers.CharField(required=False, allow_blank=True)
    notes = serializers.CharField(required=False, allow_blank=True)
    action_type = serializers.ChoiceField(
        choices=['rx', 'bill', 'appointment'],
        required=False,
        default='appointment',
    )

    def validate(self, attrs):
        if not attrs.get('patient_id') and not attrs.get('full_name', '').strip():
            raise serializers.ValidationError('Provide either an existing patient_id or patient full_name.')
        return attrs
