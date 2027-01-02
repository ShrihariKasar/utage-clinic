import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const makeIdempotencyKey = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('uh_access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const loginDoctor = async ({ username, password }) => {
  const { data } = await api.post('/auth/login/', { username, password });
  return data;
};

export const fetchMe = async () => {
  const { data } = await api.get('/auth/me/');
  return data;
};

export const fetchClinics = async () => {
  const { data } = await api.get('/clinics/');
  return data.clinics;
};

export const createClinic = async (payload) => {
  const { data } = await api.post('/clinics/', payload);
  return data.clinic;
};

export const updateClinic = async (clinicId, payload) => {
  const { data } = await api.patch(`/clinics/${clinicId}/`, payload);
  return data.clinic;
};

export const selectClinic = async (clinicId) => {
  const { data } = await api.post(`/clinics/${clinicId}/select/`);
  return data;
};

export const fetchClinicOverview = async (clinicId, dateStr) => {
  const params = dateStr ? { date: dateStr } : {};
  const { data } = await api.get(`/clinics/${clinicId}/overview/`, { params });
  return data;
};

export const fetchHiddenRanges = async (clinicId, fromDate, toDate) => {
  const params = {};
  if (fromDate && toDate) {
    params.from_date = fromDate;
    params.to_date = toDate;
  }
  const { data } = await api.get(`/clinics/${clinicId}/hidden-ranges/`, { params });
  return data;
};

export const createHiddenRange = async (clinicId, payload) => {
  const { data } = await api.post(`/clinics/${clinicId}/hidden-ranges/`, payload);
  return data;
};

export const toggleHiddenRange = async (clinicId, rangeId, isActive) => {
  const { data } = await api.patch(`/clinics/${clinicId}/hidden-ranges/${rangeId}/`, {
    is_active: isActive,
  });
  return data;
};

export const deleteHiddenRange = async (clinicId, rangeId) => {
  const { data } = await api.delete(`/clinics/${clinicId}/hidden-ranges/${rangeId}/`);
  return data;
};

export const fetchDashboard = async ({ clinicId, date, category, status, search }) => {
  const params = { clinic_id: clinicId, date, category };
  if (status) params.status = status;
  if (search) params.search = search;
  const { data } = await api.get('/dashboard/', { params });
  return data;
};

export const fetchConsultations = async ({
  clinicId,
  fromDate,
  toDate,
  search,
  page = 1,
  pageSize = 50,
}) => {
  const params = {
    clinic_id: clinicId,
    from_date: fromDate,
    to_date: toDate,
    page,
    page_size: pageSize,
  };
  if (search) params.search = search;
  const { data } = await api.get('/consultations/', { params });
  return data;
};

export const createAppointment = async (payload) => {
  const { data } = await api.post('/appointments/', payload);
  return data;
};

export const updateAppointmentStatus = async (appointmentId, payload) => {
  const { data } = await api.patch(`/appointments/${appointmentId}/status/`, payload);
  return data;
};

export const summarizeAppointmentConversation = async (appointmentId, payload) => {
  const { data } = await api.post(`/appointments/${appointmentId}/ai-summarize/`, payload);
  return data;
};

export const sendAppointmentSession = async (appointmentId, payload) => {
  const { data } = await api.post(`/appointments/${appointmentId}/send-session/`, payload);
  return data;
};

export const fetchVisitPad = async (appointmentId) => {
  const { data } = await api.get(`/appointments/${appointmentId}/visit-pad/`);
  return data;
};

export const createVisitRecord = async (appointmentId, payload) => {
  const { data } = await api.post(`/appointments/${appointmentId}/visit-pad/`, payload);
  return data;
};

export const updatePatientTags = async (patientId, tags) => {
  const { data } = await api.patch(`/patients/${patientId}/tags/`, { tags });
  return data;
};

export const uploadPatientDocument = async (patientId, docItem) => {
  const { data } = await api.post(`/patients/${patientId}/documents/`, docItem);
  return data;
};

export const deletePatientDocument = async (patientId, docId) => {
  const { data } = await api.delete(`/patients/${patientId}/documents/${encodeURIComponent(docId)}/`);
  return data;
};

export const recordPatientConsent = async (patientId, payload) => {
  const { data } = await api.post(`/patients/${patientId}/consent/`, payload);
  return data;
};

export const fetchPatientAccount = async (patientId) => {
  const { data } = await api.get(`/patients/${patientId}/account/`);
  return data;
};

export const updatePatientDetails = async (patientId, payload) => {
  const { data } = await api.patch(`/patients/${patientId}/account/`, payload);
  return data;
};

export const deletePatient = async (patientId) => {
  const { data } = await api.delete(`/patients/${patientId}/account/`);
  return data;
};

export const addPatientBill = async (patientId, payload) => {
  const { data } = await api.post(`/patients/${patientId}/bills/`, payload);
  return data;
};

export const payPatientBill = async (patientId, billId, amount) => {
  const { data } = await api.post(`/patients/${patientId}/bills/${billId}/pay/`, { amount });
  return data;
};

export const deletePatientBill = async (patientId, billId) => {
  const { data } = await api.delete(`/patients/${patientId}/bills/${billId}/`);
  return data;
};

export const sendPatientReminder = async (patientId, payload) => {
  const { data } = await api.post(`/patients/${patientId}/reminders/`, payload);
  return data;
};

export const searchPatients = async (clinicId, query) => {
  const { data } = await api.get('/patients/', {
    params: { clinic_id: clinicId, q: query },
  });
  return data.patients;
};

export const fetchCenterPatients = async (clinicId, query = '') => {
  const params = { clinic_id: clinicId, include_billing: 1, limit: 500 };
  if (query && query.trim()) params.q = query.trim();
  const { data } = await api.get('/patients/', { params });
  return {
    patients: data.patients || [],
    appointments: data.appointments || [],
    doctors: data.doctors || [],
    eeg_orders: data.eeg_orders || [],
  };
};

export const searchAllCentersPatients = async (query = '') => {
  const params = { all_centers: 1, include_billing: 1, limit: 150 };
  if (query && query.trim()) params.q = query.trim();
  const { data } = await api.get('/patients/', { params });
  return data.patients || [];
};

export const createPatient = async (payload) => {
  const { data } = await api.post('/patients/', payload);
  return data;
};

export const uploadPatientList = async (payload) => {
  const { data } = await api.post('/patients/upload/', payload);
  return data;
};

export const fetchReports = async (clinicId) => {
  const { data } = await api.get('/reports/', { params: { clinic_id: clinicId } });
  return data;
};

export const fetchCenterAdmins = async () => {
  const { data } = await api.get('/super-admin/center-admins/');
  return data.admins;
};

export const fetchReceptionists = async (clinicId) => {
  const params = clinicId ? { clinic_id: clinicId } : {};
  const { data } = await api.get('/receptionists/', { params });
  return data.receptionists || [];
};

export const createReceptionist = async (payload) => {
  const { data } = await api.post('/receptionists/', payload);
  return data;
};

export const updateReceptionist = async (userId, payload) => {
  const { data } = await api.patch(`/receptionists/${userId}/`, payload);
  return data;
};

export const deleteReceptionist = async (userId) => {
  const { data } = await api.delete(`/receptionists/${userId}/`);
  return data;
};

export const fetchEegOrders = async (clinicId) => {
  const params = clinicId ? { clinic_id: clinicId } : {};
  const { data } = await api.get('/eeg-orders/', { params });
  return {
    orders: data.orders || [],
    technicians: data.technicians || [],
    myProfileId: data.my_profile_id || null,
  };
};

export const createEegOrder = async (payload) => {
  const { data } = await api.post('/eeg-orders/', payload);
  return data;
};

export const updateEegOrder = async (orderId, payload) => {
  const { data } = await api.patch(`/eeg-orders/${orderId}/`, payload);
  return data;
};

export const createCenterAdmin = async (payload) => {
  const { data } = await api.post('/super-admin/center-admins/', payload);
  return data;
};

export const updateCenterAdmin = async (userId, payload) => {
  const { data } = await api.patch(`/super-admin/center-admins/${userId}/`, payload);
  return data;
};

export const fetchFormatTemplates = async () => {
  const { data } = await api.get('/super-admin/format-templates/');
  return data.templates;
};

export const downloadFormatTemplate = async (filename) => {
  const response = await api.get(
    `/super-admin/format-templates/${encodeURIComponent(filename)}/download/`,
    { responseType: 'blob' }
  );
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

export const fetchDoctorFormAssignments = async (doctorId) => {
  const params = doctorId ? { doctor_id: doctorId } : {};
  const { data } = await api.get('/super-admin/form-assignments/', { params });
  return data;
};

export const saveDoctorFormAssignment = async (payload) => {
  const { data } = await api.post('/super-admin/form-assignments/', payload);
  return data;
};

export const deleteDoctorFormAssignment = async (assignmentId) => {
  const { data } = await api.delete(`/super-admin/form-assignments/${assignmentId}/`);
  return data;
};

export const fetchDoctors = async (clinicId) => {
  const params = clinicId ? { clinic_id: clinicId } : {};
  const { data } = await api.get('/doctors/', { params });
  return data.doctors || [];
};

export const updateDoctor = async (userId, payload) => {
  const { data } = await api.patch(`/doctors/${userId}/`, payload);
  return data;
};

export const fetchSuperAdminAlerts = async () => {
  const { data } = await api.get('/super-admin/alerts/');
  return data;
};

export const updateSuperAdminAlerts = async (payload) => {
  const { data } = await api.patch('/super-admin/alerts/', payload);
  return data;
};

export const notifySuperAdmin = async (payload) => {
  const { data } = await api.post('/alerts/notify-super-admin/', payload);
  return data;
};

export const fetchSuperAdminActivityLogs = async ({
  clinicId = '',
  category = 'all',
  search = '',
  date = '',
  limit = 250,
} = {}) => {
  const params = {};
  if (clinicId) params.clinic_id = clinicId;
  if (category && category !== 'all') params.category = category;
  if (search) params.search = search;
  if (date) params.date = date;
  if (limit) params.limit = limit;
  const { data } = await api.get('/super-admin/activity-logs/', { params });
  return data;
};

export const fetchSavedPrescriptionsApi = async (clinicId = null, patientId = null) => {
  const params = {};
  if (clinicId) params.clinic_id = clinicId;
  if (patientId) params.patient_id = patientId;
  const { data } = await api.get('/saved-prescriptions/', { params });
  return data?.prescriptions || [];
};

export const createSavedPrescriptionApi = async (payload) => {
  const { data } = await api.post('/saved-prescriptions/', payload);
  return data;
};

export const deleteSavedPrescriptionApi = async (dbId) => {
  const { data } = await api.delete(`/saved-prescriptions/${dbId}/`);
  return data;
};

export const fetchVisitTemplatesApi = async () => {
  const { data } = await api.get('/visit-templates/');
  return data?.templates || [];
};

export const createVisitTemplateApi = async (payload) => {
  const { data } = await api.post('/visit-templates/', payload);
  return data;
};

export const deleteVisitTemplateApi = async (dbId) => {
  const { data } = await api.delete(`/visit-templates/${dbId}/`);
  return data;
};

export default api;
