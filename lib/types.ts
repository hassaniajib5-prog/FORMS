export interface EmployeeData {
  // المعلومات الأساسية
  fullName: string; // الاسم الكامل
  hiringNumber: string; // رقم التأجير
  dateOfBirth: string; // تاريخ الازدياد
  maritalStatus: string; // الحالة العائلية
  nationalId: string; // رقم البطاقة الوطنية

  // المعلومات المهنية
  grade: string; // الدرجة
  gradeDate: string; // تاريخ الدرجة
  rank: string; // الرتبة
  rankDate: string; // تاريخ الرتبة

  // معلومات التفتيش
  lastCheckpoint: string; // آخر نقطة تفتيش
  inspectorName: string; // اسم المفتش
  inspectionDate: string; // تاريخ التفتيش

  // الشهادات
  lastCertificate: string; // آخر شهادة محصل عليها
  specialization: string; // التخصص
  issuingInstitution: string; // المؤسسة المسلمة للشهادة
  certificateCity: string; // مدينة الحصول على الشهادة
  certificateDate: string; // تاريخ الشهادة

  // بيانات النظام
  submittedAt?: string; // وقت الإرسال
  updatedAt?: string; // وقت آخر تحديث
}

export interface Employee {
  id: string;
  name: string;
  token: string;
  createdAt: string;
  data?: EmployeeData;
}

export interface AppConfig {
  companyName: string;
  adminName: string;
  adminToken?: string;
}

export interface StorageData {
  employees: Employee[];
  config: AppConfig;
}

/** بيانات الموظف التي يمكن مشاركتها معه دون كشف بقية الموظفين. */
export interface PublicEmployee {
  id: string;
  name: string;
  token: string;
  createdAt: string;
  data?: EmployeeData;
}
