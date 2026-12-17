from django.contrib import admin

from .models import (
    Appointment,
    Clinic,
    DoctorProfile,
    HiddenDateRange,
    Patient,
    PatientBill,
    PatientVisit,
    PaymentReminder,
    SessionShareLog,
)

admin.site.register(Clinic)
admin.site.register(DoctorProfile)
admin.site.register(Patient)
admin.site.register(Appointment)
admin.site.register(PatientVisit)
admin.site.register(PatientBill)
admin.site.register(PaymentReminder)
admin.site.register(SessionShareLog)
admin.site.register(HiddenDateRange)
