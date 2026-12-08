import type { KnowledgeFact, LogicalRule, QueryStatus } from '../knowledgeEngine/types';

export type UserRole = 'admin' | 'user';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export interface StudentRecord {
  id: string;
  studentId: string;
  fullName: string;
  email: string;
  encryptedEmail: string;
  emailMasked: string;
  departmentId: string;
  departmentName: string;
  yearOfStudy: number;
  semester: number;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface FacultyRecord {
  id: string;
  facultyId: string;
  fullName: string;
  email: string;
  encryptedEmail: string;
  emailMasked: string;
  departmentId: string;
  departmentName: string;
  designation: string;
  specialization: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface DepartmentRecord {
  id: string;
  departmentId: string;
  departmentName: string;
  departmentHeadId: string;
  departmentHeadName: string;
  description: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface CourseRecord {
  id: string;
  courseId: string;
  courseName: string;
  courseCode: string;
  credits: number;
  departmentId: string;
  departmentName: string;
  assignedFacultyId: string;
  assignedFacultyName: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface QueryHistoryRecord {
  id: string;
  question: string;
  structuredQuery: string;
  answer: string;
  status: QueryStatus;
  reasoningMode: 'forward' | 'backward' | 'direct';
  supportingFactCount: number;
  appliedRuleCount: number;
  ownerId: string;
  createdAt: string;
}

export interface UniverseDataset {
  students: StudentRecord[];
  faculty: FacultyRecord[];
  departments: DepartmentRecord[];
  courses: CourseRecord[];
  facts: KnowledgeFact[];
  rules: LogicalRule[];
  queryHistory: QueryHistoryRecord[];
}
