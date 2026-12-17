from datetime import date, time, timedelta
from decimal import Decimal

from django.contrib.auth.models import User
from django.core.management.base import BaseCommand

from clinic.models import (
    Appointment,
    Clinic,
    DoctorProfile,
    Patient,
    PatientBill,
    PatientVisit,
    PaymentReminder,
)


CLINICS_DATA = [
    {
        'clinic_code': 'UTG-LTR-01',
        'name': 'Utage Child Developement Centre, LATUR',
        'address': '1st Floor Chitikiran Hotel,Opp.Teshil Ofiice,Main Road Latur',
        'city': 'Latur',
        'display_order': 1,
    },
    {
        'clinic_code': 'UTG-HYD-02',
        'name': 'Utage child Development Centre- NARAYANAGUDA',
        'address': (
            '#102, 1st Floor, Gurupartha Estate, Near YMCA, Opp. Indian Oli Petrol Pump, '
            'Narayanaguda, Hyderabad.'
        ),
        'city': 'Hyderabad',
        'display_order': 2,
    },
    {
        'clinic_code': 'UTG-NND-03',
        'name': 'Utage Child Development Centre, Nanded',
        'address': 'Opp.S.P.Office Vajirabad,Nanded',
        'city': 'Nanded',
        'display_order': 3,
    },
    {
        'clinic_code': 'UMG-LTR-04',
        'name': 'UMANG INSTITUTE OF AUTISM & MULTIDISABILITY RESEARCH CENTRE, Latur',
        'address': 'Backside Collector Office, Barshi Road, Latur-413512',
        'city': 'Latur',
        'display_order': 4,
    },
    {
        'clinic_code': 'UTG-PUN-05',
        'name': 'Utage Child Development Centre, Pune',
        'address': '2nd Floor, Shivaji Nagar Medical Plaza, JM Road, Pune-411004',
        'city': 'Pune',
        'display_order': 5,
    },
]

APPOINTMENT_PATIENTS = [
    # code, name, age, gender, phone, guardian, visits, days_ago, token, time_val, wait_mins, status, purpose
    ('UP79', 'Sanvi Dhigare', 4, 'Female', '9823011223', 'Rajesh Dhigare', 8, 23, 28, time(15, 0), 128, Appointment.STATUS_BOOKED, 'Speech Therapy'),
    ('UP218', 'Advik Vikas Singh', 7, 'Male', '9823044556', 'Vikas Singh', 0, None, 30, time(15, 0), 128, Appointment.STATUS_ARRIVED, 'Behaviour Modification Therapy'),
    ('UP8', 'Heeya Patel', 10, 'Female', '9765122334', 'Nilesh Patel', 10, 72, 33, time(15, 45), 83, Appointment.STATUS_ON_GOING, 'Occupational Therapy'),
    ('UP223', 'Shivay Pandey', 5, 'Male', '9890233445', 'Rohan Pandey', 1, 114, 35, time(15, 45), 83, Appointment.STATUS_BOOKED, 'Speech Therapy'),
    ('UP144', 'Samihan Joglekar', 6, 'Male', '9922344556', 'Pranav Joglekar', 1, 228, 32, time(15, 45), 83, Appointment.STATUS_REVIEWED, 'Behaviour Modification Therapy'),
    ('UP219', 'Aarav Deshmukh', 7, 'Male', '9850455667', 'Prashant Deshmukh', 0, None, 31, time(15, 45), 83, Appointment.STATUS_BOOKED, 'Occupational Therapy'),
    ('UP112', 'Myra Shinde', 6, 'Female', '9881566778', 'Kavita Shinde', 4, 14, 24, time(11, 30), 0, Appointment.STATUS_REVIEWED, 'Speech Therapy'),
    ('UP165', 'Reyansh Patil', 8, 'Male', '9766677889', 'Nitin Patil', 6, 30, 25, time(12, 15), 0, Appointment.STATUS_CANCELLED, 'Occupational Therapy'),
]

TELE_AND_CONSULT_PATIENTS = [
    ('UP301', 'Ira Chavan', 3, 'Female', '9850455667', 'Pooja Chavan', 3, 18, 1, time(10, 30), 25, Appointment.STATUS_BOOKED, 'Early Autism Screening', Appointment.CATEGORY_TELE_CONSULT),
    ('UP302', 'Kabir Joshi', 9, 'Male', '9881566778', 'Amol Joshi', 5, 45, 2, time(11, 0), 15, Appointment.STATUS_ON_GOING, 'Learning Disability Assessment', Appointment.CATEGORY_TELE_CONSULT),
    ('UP303', 'Saanvi More', 5, 'Female', '9766677889', 'Deepak More', 2, 12, 3, time(11, 45), 0, Appointment.STATUS_REVIEWED, 'Speech Articulation Tele-Session', Appointment.CATEGORY_TELE_CONSULT),
    ('UP304', 'Vivaan Jadhav', 4, 'Male', '9765122334', 'Mahesh Jadhav', 7, 29, 4, time(13, 0), 20, Appointment.STATUS_ARRIVED, 'Developmental Milestone Check', Appointment.CATEGORY_CONSULT),
    ('UP305', 'Ananya Kulkarni', 7, 'Female', '9823044556', 'Sneha Kulkarni', 4, 60, 5, time(13, 30), 0, Appointment.STATUS_REVIEWED, 'Sensory Integration Review', Appointment.CATEGORY_CONSULT),
]

CONSULTATION_PATIENTS = [
    ('UP7', 'Arya Patil', 7, 'Years', 'Female', '8552003645', 3, 'Developmental Review'),
    ('UP275', 'Prashast Singh', 3, 'Years', 'Male', '9711807432', 3, 'Speech Therapy'),
    ('UP255', 'Chinmayi Deoghare', 5, 'Years', 'Female', '8087159633', 4, 'Occupational Therapy'),
    ('UP24', 'Abhidnya Bongare', 5, 'Years', 'Female', '9420872344', 3, 'Behaviour Modification Therapy'),
    ('UP291', 'Vedansh Chaudhari', 4, 'Years', 'Male', '7588011608', 3, 'Speech Therapy'),
    ('UP281', 'Rudra Vijay Hire', 5, 'Years', 'Male', '8261854530', 3, 'Sensory Integration'),
    ('UP290', 'Reiyaansh Khandelwal', 4, 'Years', 'Male', '8763705454', 3, 'ADHD Follow-up'),
    ('UP289', 'Arnav Chinchore', 10, 'Years', 'Male', '9930783550', 4, 'Learning Assessment'),
    ('UP288', 'Sidharth Kamble', 18, 'Years', 'Male', '9767856616', 3, 'Behavioral Therapy'),
    ('UP263', 'Sharvil Varma', 1, 'Months', 'Male', '8605835305', 3, 'Early Screening'),
    ('UP39', 'Ritesh Mirewad', 9, 'Years', 'Male', '9960147312', 3, 'Speech Articulation'),
    ('UP287', 'Vansh Tupe', 4, 'Years', 'Male', '8369743873', 4, 'Occupational Therapy'),
    ('UP286', 'Lalita Deshpande', 6, 'Months', 'Female', '9619175498', 3, 'Milestone Check'),
    ('UP285', 'Druva Salunkhe', 3, 'Years', 'Male', '7248301333', 4, 'Speech Therapy'),
    ('UP284', 'Arya Jadhav', 5, 'Years', 'Female', '9834044973', 3, 'Sensory Integration'),
]


class Command(BaseCommand):
    help = 'Seed demo doctor account, Utage clinics, patients, and appointments.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--reset',
            action='store_true',
            help='Clear existing patients and appointments before seeding fresh sample data.',
        )

    def handle(self, *args, **options):
        user, _ = User.objects.get_or_create(
            username='dr.utage',
            defaults={
                'first_name': 'Rajesh',
                'last_name': 'Utage',
                'email': 'dr.utage@utagehealthcare.in',
            },
        )
        user.set_password('password123')
        user.save()

        doctor, _ = DoctorProfile.objects.get_or_create(
            user=user,
            defaults={
                'doctor_code': 'HPL6338',
                'specialization': 'Developmental & Behavioral Pediatrics',
                'phone': '9822006338',
            },
        )

        clinics = []
        for entry in CLINICS_DATA:
            clinic, _ = Clinic.objects.update_or_create(
                clinic_code=entry['clinic_code'],
                defaults={
                    'name': entry['name'],
                    'address': entry['address'],
                    'city': entry['city'],
                    'display_order': entry['display_order'],
                    'is_active': True,
                },
            )
            clinics.append(clinic)
            doctor.clinics.add(clinic)

        if options.get('reset'):
            PaymentReminder.objects.all().delete()
            PatientBill.objects.all().delete()
            PatientVisit.objects.all().delete()
            Appointment.objects.all().delete()
            Patient.objects.all().delete()

        today = date.today()
        sample_rx = [
            {'type': 'SAC.', 'medicine': 'BRUG BIOME SACHET', 'dosage': '1-0-0', 'unit': 'units', 'when': 'After Food', 'frequency': 'daily', 'duration': '30 days', 'qty': '', 'notes': ''},
            {'type': 'TAB.', 'medicine': 'RICOTEN FORTE', 'dosage': '0-0-1/2', 'unit': 'mg', 'when': 'After Food', 'frequency': 'daily', 'duration': '30 days', 'qty': '15', 'notes': ''},
            {'type': 'TAB.', 'medicine': 'NEUROVDRIN-15', 'dosage': '1.5-0-1.5', 'unit': 'tab', 'when': 'After Food', 'frequency': 'daily', 'duration': '30 days', 'qty': '90', 'notes': ''},
            {'type': 'SYP.', 'medicine': 'NEO BRAIN PLUS', 'dosage': '5-0-5', 'unit': 'ml', 'when': 'After Food', 'frequency': 'daily', 'duration': '30 days', 'qty': '', 'notes': ''},
            {'type': 'SYP.', 'medicine': 'HOPENTA', 'dosage': '2-0-2', 'unit': 'ml', 'when': 'After Food', 'frequency': 'daily', 'duration': '30 days', 'qty': '300', 'notes': ''},
        ]
        past_visit_dates = [
            date(2026, 10, 21),
            date(2026, 9, 30),
            date(2026, 7, 15),
            date(2026, 5, 12),
            date(2026, 3, 18),
            date(2026, 1, 20),
            date(2025, 11, 26),
        ]

        if Appointment.objects.count() == 0:
            for clinic in clinics:
                for (
                    code,
                    name,
                    age,
                    gender,
                    phone,
                    guardian,
                    visits,
                    days_ago,
                    token,
                    sched_time,
                    wait_mins,
                    st,
                    purpose,
                ) in APPOINTMENT_PATIENTS:
                    last_visit = today - timedelta(days=days_ago) if days_ago else None
                    patient = Patient.objects.create(
                        clinic=clinic,
                        patient_code=code,
                        full_name=name,
                        age=age,
                        gender=gender,
                        phone=phone,
                        guardian_name=guardian,
                        total_visits=visits,
                        last_visit_date=last_visit,
                    )
                    appt = Appointment.objects.create(
                        clinic=clinic,
                        doctor=doctor,
                        patient=patient,
                        category=Appointment.CATEGORY_APPOINTMENT,
                        status=st,
                        scheduled_date=today,
                        scheduled_time=sched_time,
                        token_number=token,
                        wait_minutes=wait_mins,
                        purpose=purpose,
                        chief_complaint=purpose,
                        notes='Therapy schedule confirmed.',
                    )
                    for idx, v_date in enumerate(past_visit_dates):
                        PatientVisit.objects.create(
                            patient=patient,
                            clinic=clinic,
                            appointment=appt if idx == 0 else None,
                            doctor_name='Prashant R.Utage',
                            visit_date=v_date,
                            visit_number=len(past_visit_dates) - idx,
                            chief_complaints='IMPULSIVITY INCREASED\nHYPERACTIVITY INCREASED' if idx == 0 else f'{purpose.upper()} FOLLOW-UP',
                            diagnosis=(
                                'MILD TO MODERATE ASD\nFRAT-418-POSITIVE\nEEG-NORMAL\n'
                                'BKT IQ 85\nVSMS-83\nISAA-92\nADHD'
                            ),
                            prescriptions=sample_rx if idx == 0 else sample_rx[:3],
                            advice='PLAN - AXEPTA-10 - 1/2 TABLET MORNING',
                            referred_to='PRASHANT UTAGE',
                            tests_requested='OCCUPATIONAL THERAPY, SPEECH THERAPY AND BEHAVIOR THERAPY',
                            next_visit_date=date(2026, 11, 18) if idx == 0 else v_date + timedelta(days=30),
                        )

                for (
                    code,
                    name,
                    age,
                    gender,
                    phone,
                    guardian,
                    visits,
                    days_ago,
                    token,
                    sched_time,
                    wait_mins,
                    st,
                    purpose,
                    cat,
                ) in TELE_AND_CONSULT_PATIENTS:
                    last_visit = today - timedelta(days=days_ago) if days_ago else None
                    patient = Patient.objects.create(
                        clinic=clinic,
                        patient_code=code,
                        full_name=name,
                        age=age,
                        gender=gender,
                        phone=phone,
                        guardian_name=guardian,
                        total_visits=visits,
                        last_visit_date=last_visit,
                    )
                    Appointment.objects.create(
                        clinic=clinic,
                        doctor=doctor,
                        patient=patient,
                        category=cat,
                        status=st,
                        scheduled_date=today,
                        scheduled_time=sched_time,
                        token_number=token,
                        wait_minutes=wait_mins,
                        purpose=purpose,
                        chief_complaint=purpose,
                        notes='Initial developmental evaluation recorded.',
                        meeting_link=(
                            f'https://tele.utagehealthcare.in/room/{clinic.clinic_code.lower()}-{token}'
                            if cat == Appointment.CATEGORY_TELE_CONSULT
                            else ''
                        ),
                    )

                for idx, (code, name, age, age_unit, gender, phone, days_ago, purpose) in enumerate(
                    CONSULTATION_PATIENTS, start=1
                ):
                    last_visit = today - timedelta(days=days_ago)
                    patient = Patient.objects.create(
                        clinic=clinic,
                        patient_code=code,
                        full_name=name,
                        age=age,
                        age_unit=age_unit,
                        gender=gender,
                        phone=phone,
                        total_visits=2,
                        last_visit_date=last_visit,
                    )
                    appt = Appointment.objects.create(
                        clinic=clinic,
                        doctor=doctor,
                        patient=patient,
                        category=Appointment.CATEGORY_CONSULT,
                        status=Appointment.STATUS_REVIEWED,
                        scheduled_date=last_visit,
                        scheduled_time=time(10 + (idx % 6), 15),
                        token_number=50 + idx,
                        purpose=purpose,
                        chief_complaint=purpose,
                    )
                    PatientVisit.objects.create(
                        patient=patient,
                        clinic=clinic,
                        appointment=appt,
                        doctor_name='Prashant R.Utage',
                        visit_date=last_visit,
                        visit_number=2,
                        chief_complaints=purpose.upper(),
                        diagnosis='MILD TO MODERATE ASD\nADHD',
                        prescriptions=sample_rx[:3],
                        advice='PLAN - CONTINUE REGULAR THERAPY',
                        referred_to='PRASHANT UTAGE',
                        tests_requested='OCCUPATIONAL THERAPY, SPEECH THERAPY',
                        next_visit_date=date(2027, 1, 20),
                    )
                    sample_bills = [
                        ('Neuro Consultation', 800, 0, 800, date(2026, 8, 18), PatientBill.STATUS_PAID),
                        ('Speech Therapy', 1200, 100, 1100, date(2026, 9, 14), PatientBill.STATUS_PAID),
                        ('Occupational Therapy', 1300, 0, 1300, date(2026, 10, 21), PatientBill.STATUS_PAID),
                        ('Behaviour Modification Therapy', 1500, 150, 1000, date(2026, 11, 16), PatientBill.STATUS_PARTIAL),
                        ('Neuro Consultation', 900, 0, 900, last_visit, PatientBill.STATUS_PAID),
                        ('Speech Therapy Package', 1800, 200, 0, today, PatientBill.STATUS_DUE),
                    ]
                    for b_idx, (svc, unit_p, disc, paid_p, b_date, b_status) in enumerate(sample_bills, start=1):
                        net_p = unit_p - disc
                        PatientBill.objects.create(
                            patient=patient,
                            clinic=clinic,
                            bill_number=f'INV-{patient.id}-{100 + b_idx}',
                            service_name=svc,
                            unit_price=Decimal(unit_p),
                            discount=Decimal(disc),
                            net_amount=Decimal(net_p),
                            paid_amount=Decimal(paid_p),
                            bill_date=b_date,
                            status=b_status,
                        )
                    PaymentReminder.objects.create(
                        patient=patient,
                        title='Speech Therapy Package Balance Due',
                        due_date=today + timedelta(days=5),
                        amount=Decimal(1600),
                        channel='WhatsApp / SMS',
                        status='scheduled',
                    )
                    PaymentReminder.objects.create(
                        patient=patient,
                        title='Next Follow-up & Neuro Consultation',
                        due_date=date(2027, 1, 20),
                        amount=Decimal(900),
                        channel='SMS Reminder',
                        status='scheduled',
                    )

        self.stdout.write(
            self.style.SUCCESS(
                f'Seeded doctor dr.utage ({doctor.doctor_code}) with {len(clinics)} clinics.'
            )
        )
