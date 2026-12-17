from datetime import date

from django.contrib.auth.models import User
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from clinic.models import Appointment, Clinic, DoctorProfile, Patient


class ClinicFlowAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='dr.utage',
            email='dr.utage@utagehealthcare.in',
            password='password123',
            first_name='Rajesh',
            last_name='Utage',
        )
        self.doctor = DoctorProfile.objects.create(
            user=self.user,
            doctor_code='HPL6338',
        )
        self.clinic = Clinic.objects.create(
            name='Utage Child Developement Centre, LATUR',
            address='1st Floor Chitikiran Hotel,Opp.Teshil Ofiice,Main Road Latur',
            city='Latur',
            clinic_code='UTG-LTR-01',
            display_order=1,
        )
        self.doctor.clinics.add(self.clinic)

    def _authenticate(self):
        res = self.client.post(
            reverse('auth-login'),
            {'username': 'dr.utage', 'password': 'password123'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        token = res.data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        return res.data

    def test_login_and_select_clinic_and_dashboard_flow(self):
        login_data = self._authenticate()
        self.assertEqual(login_data['user']['doctor_code'], 'HPL6338')

        clinics_res = self.client.get(reverse('clinic-list'))
        self.assertEqual(clinics_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(clinics_res.data['clinics']), 1)

        select_res = self.client.post(
            reverse('clinic-select', kwargs={'clinic_id': self.clinic.id})
        )
        self.assertEqual(select_res.status_code, status.HTTP_200_OK)
        self.assertEqual(select_res.data['doctor_code'], 'HPL6338')

        create_res = self.client.post(
            reverse('appointment-create'),
            {
                'clinic_id': self.clinic.id,
                'full_name': 'Aarav Deshmukh',
                'age': 5,
                'gender': 'Male',
                'phone': '9823011223',
                'category': 'tele_consult',
                'scheduled_date': date.today().isoformat(),
                'scheduled_time': '11:30:00',
                'chief_complaint': 'Speech delay review',
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        appt_id = create_res.data['id']

        dash_res = self.client.get(
            reverse('dashboard-summary'),
            {
                'clinic_id': self.clinic.id,
                'date': date.today().isoformat(),
                'category': 'tele_consult',
            },
        )
        self.assertEqual(dash_res.status_code, status.HTTP_200_OK)
        self.assertEqual(dash_res.data['counts']['total'], 1)
        self.assertEqual(dash_res.data['counts']['pending'], 1)
        self.assertEqual(dash_res.data['counts']['complete'], 0)

        patch_res = self.client.patch(
            reverse('appointment-status-update', kwargs={'appointment_id': appt_id}),
            {'status': 'complete'},
            format='json',
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)

        dash_after = self.client.get(
            reverse('dashboard-summary'),
            {
                'clinic_id': self.clinic.id,
                'date': date.today().isoformat(),
                'category': 'tele_consult',
            },
        )
        self.assertEqual(dash_after.data['counts']['complete'], 1)
        self.assertEqual(dash_after.data['counts']['pending'], 0)

    def test_upload_patient_list_csv(self):
        self._authenticate()
        csv_payload = (
            'full_name,age,gender,phone,guardian_name,chief_complaint\n'
            'Diya Sharma,6,Female,9811122233,Ritu Sharma,Therapy check\n'
            'Rohan Verma,7,Male,9811122244,Amit Verma,Speech follow-up\n'
        )
        res = self.client.post(
            reverse('patient-upload'),
            {
                'clinic_id': self.clinic.id,
                'date': date.today().isoformat(),
                'category': 'tele_consult',
                'csv_text': csv_payload,
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['created_count'], 2)
        self.assertEqual(Patient.objects.filter(clinic=self.clinic).count(), 2)
        self.assertEqual(Appointment.objects.filter(clinic=self.clinic).count(), 2)

    def test_ai_conversation_summary(self):
        self._authenticate()
        patient = Patient.objects.create(
            clinic=self.clinic,
            patient_code='UP79',
            full_name='Sanvi Dhigare',
            age=4,
            gender='Female',
            phone='9823011223',
        )
        appt = Appointment.objects.create(
            clinic=self.clinic,
            doctor=self.doctor,
            patient=patient,
            category=Appointment.CATEGORY_APPOINTMENT,
            status=Appointment.STATUS_BOOKED,
            scheduled_date=date.today(),
            scheduled_time='15:00:00',
            token_number=28,
            purpose='Speech Therapy',
        )
        transcript = (
            'Doctor: How is Sanvi responding to words over the past 2 months?\n'
            'Parent: She still has speech delay and limited eye contact, though sleep is stable.\n'
            'Doctor: We will continue Speech Therapy twice weekly and review after 2 weeks.'
        )
        res = self.client.post(
            reverse('appointment-ai-summarize', kwargs={'appointment_id': appt.id}),
            {'transcript': transcript, 'apply_to_notes': True},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        summary = res.data['ai_summary']
        self.assertIn('Speech Delay', summary['chief_complaints'])
        self.assertIn('Speech Therapy', summary['medications_and_therapy'])
        self.assertTrue(summary['concise_summary'])
        appt.refresh_from_db()
        self.assertEqual(appt.transcript, transcript)
        self.assertTrue(appt.notes.startswith('S (Subjective):'))
        self.assertIn('en', summary['multilingual_summaries'])
        self.assertIn('mr', summary['multilingual_summaries'])
        self.assertIn('hi', summary['multilingual_summaries'])

        # Test Marathi + Hindi mixed speech transcript
        mr_hi_transcript = (
            'Patient: गेल्या 2 महिन्यांपासून बोलण्यात उशीर आहे आणि तो खूप अतिचंचल आहे.\n'
            'Doctor: ठीक आहे, स्पीच थेरेपी और ऑक्युपेशनल थेरपी जारी रखें और 2 हफ्ते बाद दिखाने आएं।'
        )
        res2 = self.client.post(
            reverse('appointment-ai-summarize', kwargs={'appointment_id': appt.id}),
            {'transcript': mr_hi_transcript},
            format='json',
        )
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        s2 = res2.data['ai_summary']
        self.assertIn('Speech Delay', s2['chief_complaints'])
        self.assertIn('Hyperactivity / Restlessness', s2['chief_complaints'])
        self.assertTrue(s2['multilingual_summaries']['mr']['concise_summary'])
        self.assertTrue(s2['multilingual_summaries']['hi']['concise_summary'])

    def test_visit_pad_get_create_and_tags(self):
        self._authenticate()
        patient = Patient.objects.create(
            clinic=self.clinic,
            patient_code='UP49',
            full_name='Neeva Soni',
            age=6,
            gender='Female',
            phone='8591150060',
        )
        appt = Appointment.objects.create(
            clinic=self.clinic,
            doctor=self.doctor,
            patient=patient,
            category=Appointment.CATEGORY_APPOINTMENT,
            status=Appointment.STATUS_BOOKED,
            scheduled_date=date.today(),
            scheduled_time='15:00:00',
            token_number=28,
            purpose='Speech Therapy',
        )
        tag_res = self.client.patch(
            reverse('patient-tags', kwargs={'patient_id': patient.id}),
            {'tags': ['ASD', 'Speech']},
            format='json',
        )
        self.assertEqual(tag_res.status_code, status.HTTP_200_OK)
        self.assertEqual(tag_res.data['tags'], ['ASD', 'Speech'])

        post_res = self.client.post(
            reverse('appointment-visit-pad', kwargs={'appointment_id': appt.id}),
            {
                'chief_complaints': 'IMPULSIVITY INCREASED',
                'diagnosis': 'MILD TO MODERATE ASD',
                'prescriptions': [
                    {
                        'type': 'SAC.',
                        'medicine': 'BRUG BIOME SACHET',
                        'dosage': '1-0-0',
                        'unit': 'units',
                        'when': 'After Food',
                        'frequency': 'daily',
                        'duration': '30 days',
                        'qty': '',
                        'notes': '',
                    }
                ],
                'advice': 'PLAN - AXEPTA-10 - 1/2 TABLET MORNING',
                'referred_to': 'PRASHANT UTAGE',
                'tests_requested': 'OCCUPATIONAL THERAPY, SPEECH THERAPY',
            },
            format='json',
        )
        self.assertEqual(post_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(post_res.data['past_visits']), 1)
        self.assertEqual(post_res.data['visit_summary']['visit_number'], 2)

        get_res = self.client.get(reverse('appointment-visit-pad', kwargs={'appointment_id': appt.id}))
        self.assertEqual(get_res.status_code, status.HTTP_200_OK)
        self.assertEqual(get_res.data['patient']['tags'], ['ASD', 'Speech'])

    def test_consultations_date_range_and_pagination(self):
        self._authenticate()
        p1 = Patient.objects.create(
            clinic=self.clinic,
            patient_code='UP7',
            full_name='Arya Patil',
            age=7,
            age_unit='Years',
            gender='Female',
            phone='8552003645',
            last_visit_date=date.today(),
        )
        p2 = Patient.objects.create(
            clinic=self.clinic,
            patient_code='UP275',
            full_name='Prashast Singh',
            age=3,
            age_unit='Years',
            gender='Male',
            phone='9711807432',
            last_visit_date=date.today(),
        )
        Appointment.objects.create(
            clinic=self.clinic,
            doctor=self.doctor,
            patient=p1,
            category=Appointment.CATEGORY_CONSULT,
            status=Appointment.STATUS_REVIEWED,
            scheduled_date=date.today(),
            scheduled_time='11:00:00',
            token_number=1,
        )
        Appointment.objects.create(
            clinic=self.clinic,
            doctor=self.doctor,
            patient=p2,
            category=Appointment.CATEGORY_CONSULT,
            status=Appointment.STATUS_REVIEWED,
            scheduled_date=date.today(),
            scheduled_time='11:30:00',
            token_number=2,
        )
        res = self.client.get(
            reverse('consultations-list'),
            {'clinic_id': self.clinic.id, 'page': 1, 'page_size': 1},
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['total'], 2)
        self.assertEqual(res.data['start_index'], 1)
        self.assertEqual(res.data['end_index'], 1)
        self.assertEqual(len(res.data['results']), 1)

    def test_patient_account_bills_payments_reminders_and_charts(self):
        self._authenticate()
        patient = Patient.objects.create(
            clinic=self.clinic,
            patient_code='UP7',
            full_name='Arya Patil',
            age=7,
            age_unit='Years',
            gender='Female',
            phone='8552003645',
        )
        bill_res = self.client.post(
            reverse('patient-bill-create', kwargs={'patient_id': patient.id}),
            {
                'service_name': 'Neuro Consultation',
                'unit_price': 1000,
                'discount': 100,
                'paid_amount': 400,
            },
            format='json',
        )
        self.assertEqual(bill_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(bill_res.data['summary']['total_billed'], 900.0)
        self.assertEqual(bill_res.data['summary']['total_paid'], 400.0)
        self.assertEqual(bill_res.data['summary']['total_due'], 500.0)
        self.assertEqual(len(bill_res.data['charts']['line_series']), 1)
        self.assertEqual(len(bill_res.data['charts']['bar_series']), 1)

        bill_id = bill_res.data['bills'][0]['id']
        pay_res = self.client.post(
            reverse('patient-bill-pay', kwargs={'patient_id': patient.id, 'bill_id': bill_id}),
            {'amount': 500},
            format='json',
        )
        self.assertEqual(pay_res.status_code, status.HTTP_200_OK)
        self.assertEqual(pay_res.data['summary']['total_due'], 0.0)

        rem_res = self.client.post(
            reverse('patient-reminder-create', kwargs={'patient_id': patient.id}),
            {'title': 'Follow-up Check', 'amount': 800, 'channel': 'WhatsApp'},
            format='json',
        )
        self.assertEqual(rem_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(rem_res.data['reminders']), 1)

        overview_res = self.client.get(
            reverse('clinic-overview', kwargs={'clinic_id': self.clinic.id})
        )
        self.assertEqual(overview_res.status_code, status.HTTP_200_OK)
        self.assertEqual(overview_res.data['kpis']['registered_patients'], 1)
        self.assertEqual(overview_res.data['kpis']['total_paid'], 900.0)
        self.assertEqual(len(overview_res.data['charts']['line_series']), 1)
        self.assertEqual(len(overview_res.data['charts']['bar_series']), 1)

    def test_send_session_to_patient_or_parents(self):
        self._authenticate()
        patient = Patient.objects.create(
            clinic=self.clinic,
            patient_code='UP49',
            full_name='Neeva Soni',
            age=6,
            gender='Female',
            phone='8591150060',
            guardian_name='Meera Soni',
            email='parent@example.com',
        )
        appt = Appointment.objects.create(
            clinic=self.clinic,
            doctor=self.doctor,
            patient=patient,
            category=Appointment.CATEGORY_TELE_CONSULT,
            status=Appointment.STATUS_ON_GOING,
            scheduled_date=date.today(),
            scheduled_time='11:00:00',
            token_number=12,
            purpose='Speech Therapy',
            notes='Continue Speech Therapy twice weekly.',
        )
        res = self.client.post(
            reverse('appointment-send-session', kwargs={'appointment_id': appt.id}),
            {
                'recipient_type': 'parents',
                'channel': 'WhatsApp',
                'language': 'mr',
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['share_log']['recipient_type'], 'parents')
        self.assertEqual(res.data['share_log']['recipient_name'], 'Meera Soni')
        self.assertIn('https://wa.me/918591150060', res.data['whatsapp_url'])
        self.assertEqual(len(res.data['share_history']), 1)

    def test_hide_center_data_from_to_date(self):
        self._authenticate()
        patient = Patient.objects.create(
            clinic=self.clinic,
            patient_code='UP90',
            full_name='Aarav Deshmukh',
            age=5,
            gender='Male',
            phone='9823011223',
            last_visit_date=date.today(),
        )
        Appointment.objects.create(
            clinic=self.clinic,
            doctor=self.doctor,
            patient=patient,
            category=Appointment.CATEGORY_APPOINTMENT,
            status=Appointment.STATUS_BOOKED,
            scheduled_date=date.today(),
            scheduled_time='10:00:00',
            token_number=1,
        )

        # Hide today's range
        hide_res = self.client.post(
            reverse('clinic-hidden-ranges', kwargs={'clinic_id': self.clinic.id}),
            {
                'from_date': date.today().isoformat(),
                'to_date': date.today().isoformat(),
                'reason': 'Center Holiday',
            },
            format='json',
        )
        self.assertEqual(hide_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(hide_res.data['active_count'], 1)
        range_id = hide_res.data['ranges'][0]['id']

        dash_hidden = self.client.get(
            reverse('dashboard-summary'),
            {
                'clinic_id': self.clinic.id,
                'date': date.today().isoformat(),
                'category': 'appointment',
            },
        )
        self.assertEqual(dash_hidden.data['counts']['total'], 0)
        self.assertTrue(dash_hidden.data['is_date_hidden'])

        consults_hidden = self.client.get(
            reverse('consultations-list'),
            {'clinic_id': self.clinic.id},
        )
        self.assertEqual(consults_hidden.data['total'], 0)

        # Unhide range and verify data is visible again
        unhide_res = self.client.patch(
            reverse(
                'clinic-hidden-range-detail',
                kwargs={'clinic_id': self.clinic.id, 'range_id': range_id},
            ),
            {'is_active': False},
            format='json',
        )
        self.assertEqual(unhide_res.status_code, status.HTTP_200_OK)
        self.assertEqual(unhide_res.data['active_count'], 0)

        dash_visible = self.client.get(
            reverse('dashboard-summary'),
            {
                'clinic_id': self.clinic.id,
                'date': date.today().isoformat(),
                'category': 'appointment',
            },
        )
        self.assertEqual(dash_visible.data['counts']['total'], 1)
        self.assertFalse(dash_visible.data['is_date_hidden'])

    def test_center_and_doctor_data_isolation_with_super_admin_full_access(self):
        clinic_b = Clinic.objects.create(
            name='Utage Child Developement Centre, HYDERABAD',
            clinic_code='UTG-HYD-01',
            address='Narayanaguda, Hyderabad',
            city='Hyderabad',
            display_order=2,
        )

        # Assign self.doctor (doc_a) exclusively to self.clinic (clinic_a) with doctor role
        self.doctor.role = DoctorProfile.ROLE_DOCTOR
        self.doctor.save()
        self.doctor.clinics.add(self.clinic)

        # Second doctor in the same clinic_a
        user_a2 = User.objects.create_user(
            username='dr.sneha',
            password='password123',
            first_name='Sneha',
            last_name='Kulkarni',
        )
        doc_a2 = DoctorProfile.objects.create(
            user=user_a2,
            doctor_code='HPL7001',
            role=DoctorProfile.ROLE_DOCTOR,
        )
        doc_a2.clinics.add(self.clinic)

        # Doctor in clinic_b
        user_b = User.objects.create_user(
            username='dr.hyd',
            password='password123',
            first_name='Arjun',
            last_name='Rao',
        )
        doc_b = DoctorProfile.objects.create(
            user=user_b,
            doctor_code='HPL7002',
            role=DoctorProfile.ROLE_DOCTOR,
        )
        doc_b.clinics.add(clinic_b)

        # Center Admin for clinic_a
        admin_a_user = User.objects.create_user(
            username='admin.a',
            password='password123',
            first_name='Center',
            last_name='AdminA',
        )
        admin_a = DoctorProfile.objects.create(
            user=admin_a_user,
            doctor_code='CTR7001',
            role=DoctorProfile.ROLE_CENTER_ADMIN,
        )
        admin_a.clinics.add(self.clinic)

        # Super Admin
        super_user = User.objects.create_user(
            username='super.admin',
            password='password123',
            first_name='Super',
            last_name='Admin',
        )
        DoctorProfile.objects.create(
            user=super_user,
            doctor_code='HPL9999',
            role=DoctorProfile.ROLE_SUPER_ADMIN,
        )

        p_a1 = Patient.objects.create(
            clinic=self.clinic,
            patient_code='UH-ISO-A1',
            full_name='Patient A1',
            age=5,
            gender='Male',
            phone='9000000001',
        )
        p_a2 = Patient.objects.create(
            clinic=self.clinic,
            patient_code='UH-ISO-A2',
            full_name='Patient A2',
            age=6,
            gender='Female',
            phone='9000000002',
        )
        p_b1 = Patient.objects.create(
            clinic=clinic_b,
            patient_code='UH-ISO-B1',
            full_name='Patient B1',
            age=7,
            gender='Male',
            phone='9000000003',
        )

        appt_a1 = Appointment.objects.create(
            clinic=self.clinic,
            doctor=self.doctor,
            patient=p_a1,
            category=Appointment.CATEGORY_APPOINTMENT,
            status=Appointment.STATUS_BOOKED,
            scheduled_date=date.today(),
            scheduled_time='10:00',
            token_number=1,
        )
        appt_a2 = Appointment.objects.create(
            clinic=self.clinic,
            doctor=doc_a2,
            patient=p_a2,
            category=Appointment.CATEGORY_APPOINTMENT,
            status=Appointment.STATUS_BOOKED,
            scheduled_date=date.today(),
            scheduled_time='10:30',
            token_number=2,
        )
        appt_b1 = Appointment.objects.create(
            clinic=clinic_b,
            doctor=doc_b,
            patient=p_b1,
            category=Appointment.CATEGORY_APPOINTMENT,
            status=Appointment.STATUS_BOOKED,
            scheduled_date=date.today(),
            scheduled_time='11:00',
            token_number=1,
        )

        # 1. doc_a sees only their own appointment/patient in clinic_a
        self.client.force_authenticate(user=self.user)
        dash_a = self.client.get(
            reverse('dashboard-summary'),
            {'clinic_id': self.clinic.id, 'date': date.today().isoformat(), 'category': 'appointment'},
        )
        self.assertEqual(dash_a.status_code, status.HTTP_200_OK)
        self.assertEqual(dash_a.data['counts']['total'], 1)
        self.assertEqual(dash_a.data['appointments'][0]['id'], appt_a1.id)

        consults_a = self.client.get(
            reverse('consultations-list'),
            {'clinic_id': self.clinic.id},
        )
        self.assertEqual(consults_a.status_code, status.HTTP_200_OK)
        self.assertEqual(consults_a.data['total'], 1)

        reports_a = self.client.get(
            reverse('reports-summary'),
            {'clinic_id': self.clinic.id},
        )
        self.assertEqual(reports_a.status_code, status.HTTP_200_OK)
        self.assertEqual(reports_a.data['totals']['total_appointments'], 1)
        self.assertEqual(reports_a.data['totals']['registered_patients'], 1)

        # 2. doc_a cannot access clinic_b (center-wise isolation)
        self.assertEqual(
            self.client.get(
                reverse('dashboard-summary'),
                {'clinic_id': clinic_b.id, 'date': date.today().isoformat(), 'category': 'appointment'},
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(
                reverse('consultations-list'),
                {'clinic_id': clinic_b.id},
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(
                reverse('clinic-overview', kwargs={'clinic_id': clinic_b.id}),
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # 3. doc_a cannot access doc_a2's appointment or patient in the same clinic (doctor-wise isolation)
        self.assertEqual(
            self.client.patch(
                reverse('appointment-status-update', kwargs={'appointment_id': appt_a2.id}),
                {'status': Appointment.STATUS_ARRIVED},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(
                reverse('appointment-visit-pad', kwargs={'appointment_id': appt_a2.id}),
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(
                reverse('patient-account', kwargs={'patient_id': p_a2.id}),
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # 3b. Center Admin sees all doctors in their assigned center (2), but 403 on clinic_b
        self.client.force_authenticate(user=admin_a_user)
        dash_admin_a = self.client.get(
            reverse('dashboard-summary'),
            {'clinic_id': self.clinic.id, 'date': date.today().isoformat(), 'category': 'appointment'},
        )
        self.assertEqual(dash_admin_a.status_code, status.HTTP_200_OK)
        self.assertEqual(dash_admin_a.data['counts']['total'], 2)
        self.assertEqual(
            self.client.get(
                reverse('dashboard-summary'),
                {'clinic_id': clinic_b.id, 'date': date.today().isoformat(), 'category': 'appointment'},
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # 4. Super Admin has full access across all centers and all doctors
        self.client.force_authenticate(user=super_user)
        dash_super_a = self.client.get(
            reverse('dashboard-summary'),
            {'clinic_id': self.clinic.id, 'date': date.today().isoformat(), 'category': 'appointment'},
        )
        self.assertEqual(dash_super_a.status_code, status.HTTP_200_OK)
        self.assertEqual(dash_super_a.data['counts']['total'], 2)

        dash_super_b = self.client.get(
            reverse('dashboard-summary'),
            {'clinic_id': clinic_b.id, 'date': date.today().isoformat(), 'category': 'appointment'},
        )
        self.assertEqual(dash_super_b.status_code, status.HTTP_200_OK)
        self.assertEqual(dash_super_b.data['counts']['total'], 1)
        self.assertEqual(dash_super_b.data['appointments'][0]['id'], appt_b1.id)

        self.assertEqual(
            self.client.get(
                reverse('appointment-visit-pad', kwargs={'appointment_id': appt_a2.id}),
            ).status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.get(
                reverse('patient-account', kwargs={'patient_id': p_a2.id}),
            ).status_code,
            status.HTTP_200_OK,
        )
