from django.contrib.auth.models import User
from django.db import models


class Clinic(models.Model):
    """Represents a medical clinic or child development centre branch."""

    name = models.CharField(max_length=255)
    address = models.TextField()
    city = models.CharField(max_length=100, blank=True)
    clinic_code = models.CharField(max_length=30, unique=True)
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['display_order', 'id']

    def __str__(self):
        return self.name


class DoctorProfile(models.Model):
    """Doctor/admin account metadata including role, doctor code, and assigned clinics."""

    ROLE_SUPER_ADMIN = 'super_admin'
    ROLE_CENTER_ADMIN = 'center_admin'
    ROLE_DOCTOR = 'doctor'
    ROLE_CHOICES = [
        (ROLE_SUPER_ADMIN, 'Super Admin'),
        (ROLE_CENTER_ADMIN, 'Center Admin'),
        (ROLE_DOCTOR, 'Doctor'),
    ]

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='doctor_profile')
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default=ROLE_CENTER_ADMIN)
    doctor_code = models.CharField(max_length=20, unique=True)
    department = models.CharField(max_length=120, blank=True, default='Child Development')
    specialization = models.CharField(
        max_length=120,
        default='Pediatric & Child Development Specialist',
    )
    phone = models.CharField(max_length=20, blank=True)
    permissions = models.JSONField(default=dict, blank=True)
    notes = models.TextField(blank=True)
    clinics = models.ManyToManyField(Clinic, related_name='doctors', blank=True)

    def __str__(self):
        return f"{self.user.get_full_name() or self.user.username} ({self.doctor_code})"


class Patient(models.Model):
    """Patient registered under a clinic branch."""

    GENDER_CHOICES = [
        ('Male', 'Male'),
        ('Female', 'Female'),
        ('Other', 'Other'),
    ]

    clinic = models.ForeignKey(Clinic, on_delete=models.CASCADE, related_name='patients')
    patient_code = models.CharField(max_length=30)
    salutation = models.CharField(max_length=20, blank=True)
    full_name = models.CharField(max_length=150)
    age = models.PositiveIntegerField(default=5)
    age_unit = models.CharField(max_length=12, default='Years')
    date_of_birth = models.DateField(null=True, blank=True)
    gender = models.CharField(max_length=20, choices=GENDER_CHOICES, default='Male')
    phone = models.CharField(max_length=20)
    preferred_language = models.CharField(max_length=40, default='English')
    city = models.CharField(max_length=100, blank=True)
    address = models.TextField(blank=True)
    pin_code = models.CharField(max_length=15, blank=True)
    guardian_name = models.CharField(max_length=150, blank=True)
    blood_group = models.CharField(max_length=10, blank=True)
    email = models.EmailField(blank=True)
    tags = models.JSONField(default=list, blank=True)
    total_visits = models.PositiveIntegerField(default=0)
    last_visit_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', 'id']

    def __str__(self):
        return f"{self.full_name} ({self.patient_code})"


class Appointment(models.Model):
    """Clinical appointment, in-person consult, or tele-consult entry."""

    CATEGORY_APPOINTMENT = 'appointment'
    CATEGORY_CONSULT = 'consult'
    CATEGORY_TELE_CONSULT = 'tele_consult'

    CATEGORY_CHOICES = [
        (CATEGORY_APPOINTMENT, 'Appointments'),
        (CATEGORY_CONSULT, 'Consults'),
        (CATEGORY_TELE_CONSULT, 'Tele Consults'),
    ]

    STATUS_BOOKED = 'booked'
    STATUS_ARRIVED = 'arrived'
    STATUS_ON_GOING = 'on_going'
    STATUS_REVIEWED = 'reviewed'
    STATUS_CANCELLED = 'cancelled'
    STATUS_RESCHEDULED = 'rescheduled'
    STATUS_PENDING = 'pending'
    STATUS_IN_PROGRESS = 'in_progress'
    STATUS_COMPLETE = 'complete'

    STATUS_CHOICES = [
        (STATUS_BOOKED, 'Booked'),
        (STATUS_ARRIVED, 'Arrived'),
        (STATUS_ON_GOING, 'On-Going'),
        (STATUS_REVIEWED, 'Reviewed'),
        (STATUS_CANCELLED, 'Cancelled'),
        (STATUS_RESCHEDULED, 'Rescheduled'),
        (STATUS_PENDING, 'Pending'),
        (STATUS_IN_PROGRESS, 'In Progress'),
        (STATUS_COMPLETE, 'Complete'),
    ]

    clinic = models.ForeignKey(Clinic, on_delete=models.CASCADE, related_name='appointments')
    doctor = models.ForeignKey(DoctorProfile, on_delete=models.CASCADE, related_name='appointments')
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name='appointments')
    category = models.CharField(
        max_length=20,
        choices=CATEGORY_CHOICES,
        default=CATEGORY_TELE_CONSULT,
    )
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_PENDING,
    )
    scheduled_date = models.DateField()
    scheduled_time = models.TimeField()
    token_number = models.PositiveIntegerField(default=1)
    wait_minutes = models.PositiveIntegerField(default=0)
    purpose = models.CharField(max_length=255, blank=True)
    chief_complaint = models.CharField(max_length=255, blank=True)
    notes = models.TextField(blank=True)
    transcript = models.TextField(blank=True)
    ai_summary = models.JSONField(default=dict, blank=True)
    meeting_link = models.URLField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['scheduled_date', 'scheduled_time', 'token_number']

    def __str__(self):
        return f"{self.patient.full_name} - {self.get_category_display()} ({self.scheduled_date})"


class PatientVisit(models.Model):
    """Historical or newly created clinical visit record shown in the Visit Pad."""

    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name='visits')
    clinic = models.ForeignKey(Clinic, on_delete=models.CASCADE, related_name='visits')
    appointment = models.ForeignKey(
        Appointment,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='visit_records',
    )
    doctor_name = models.CharField(max_length=150, default='Prashant R. Utage')
    visit_date = models.DateField()
    visit_number = models.PositiveIntegerField(default=1)
    chief_complaints = models.TextField(blank=True)
    diagnosis = models.TextField(blank=True)
    prescriptions = models.JSONField(default=list, blank=True)
    advice = models.TextField(blank=True)
    referred_to = models.CharField(max_length=150, blank=True)
    tests_requested = models.TextField(blank=True)
    next_visit_date = models.DateField(null=True, blank=True)
    form_responses = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-visit_date', '-visit_number', '-id']

    def __str__(self):
        return f"{self.patient.full_name} - Visit #{self.visit_number} ({self.visit_date})"


class PatientBill(models.Model):
    """Patient billing & payment ledger line item."""

    STATUS_DUE = 'due'
    STATUS_PARTIAL = 'partial'
    STATUS_PAID = 'paid'

    STATUS_CHOICES = [
        (STATUS_DUE, 'Due'),
        (STATUS_PARTIAL, 'Partial'),
        (STATUS_PAID, 'Paid'),
    ]

    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name='bills')
    clinic = models.ForeignKey(Clinic, on_delete=models.CASCADE, related_name='bills')
    bill_number = models.CharField(max_length=30)
    service_name = models.CharField(max_length=150)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    discount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    net_amount = models.DecimalField(max_digits=10, decimal_places=2)
    paid_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    bill_date = models.DateField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_DUE)
    notes = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-bill_date', '-id']

    @property
    def balance_due(self):
        return max(0, float(self.net_amount) - float(self.paid_amount))

    def __str__(self):
        return f"{self.bill_number} - {self.service_name} ({self.status})"


class PaymentReminder(models.Model):
    """Scheduled or sent payment / follow-up reminder for a patient."""

    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name='reminders')
    title = models.CharField(max_length=200)
    due_date = models.DateField()
    amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    channel = models.CharField(max_length=30, default='WhatsApp / SMS')
    status = models.CharField(max_length=20, default='scheduled')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['due_date', '-id']

    def __str__(self):
        return f"{self.patient.full_name} - {self.title}"


class SessionShareLog(models.Model):
    """Audit log of consultation session summaries shared with patient or parents."""

    RECIPIENT_PATIENT = 'patient'
    RECIPIENT_PARENTS = 'parents'
    RECIPIENT_BOTH = 'both'

    RECIPIENT_CHOICES = [
        (RECIPIENT_PATIENT, 'Patient'),
        (RECIPIENT_PARENTS, 'Parents'),
        (RECIPIENT_BOTH, 'Patient & Parents'),
    ]

    appointment = models.ForeignKey(
        Appointment,
        on_delete=models.CASCADE,
        related_name='share_logs',
    )
    patient = models.ForeignKey(
        Patient,
        on_delete=models.CASCADE,
        related_name='session_shares',
    )
    recipient_type = models.CharField(
        max_length=20,
        choices=RECIPIENT_CHOICES,
        default=RECIPIENT_PARENTS,
    )
    recipient_name = models.CharField(max_length=150)
    recipient_phone = models.CharField(max_length=25, blank=True)
    recipient_email = models.EmailField(blank=True)
    channel = models.CharField(max_length=30, default='WhatsApp')
    language = models.CharField(max_length=10, default='en')
    message_body = models.TextField()
    sent_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-sent_at', '-id']

    def __str__(self):
        return f"{self.patient.full_name} -> {self.recipient_type} ({self.channel})"


class HiddenDateRange(models.Model):
    """Date range rule that hides a clinic center's data between from_date and to_date."""

    clinic = models.ForeignKey(Clinic, on_delete=models.CASCADE, related_name='hidden_ranges')
    from_date = models.DateField()
    to_date = models.DateField()
    reason = models.CharField(max_length=255, blank=True)
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-from_date', '-id']

    def __str__(self):
        return f"{self.clinic.clinic_code}: {self.from_date} to {self.to_date}"


class DoctorFormAssignment(models.Model):
    """Per-doctor clinical format assignment with customizable field on/off toggles."""

    doctor = models.ForeignKey(
        DoctorProfile,
        on_delete=models.CASCADE,
        related_name='form_assignments',
    )
    template_filename = models.CharField(max_length=255)
    template_title = models.CharField(max_length=255, blank=True)
    is_active = models.BooleanField(default=True)
    field_config = models.JSONField(default=list, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('doctor', 'template_filename')
        ordering = ['-updated_at', 'id']

    def __str__(self):
        return f"{self.doctor.doctor_code} -> {self.template_filename}"
