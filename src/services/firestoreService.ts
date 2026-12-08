import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type { KnowledgeFact, LogicalRule } from '../knowledgeEngine/types';
import type {
  CourseRecord,
  DepartmentRecord,
  FacultyRecord,
  QueryHistoryRecord,
  StudentRecord,
  UniverseDataset,
  UserProfile,
} from '../types/universe';
import { handleFirestoreError, OperationType } from '../utils/firestoreError';
import { apiClient } from './apiClient';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') {
    return val;
  }
  return new Date().toISOString();
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  email: string
): Promise<UserProfile> {
  const userRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'info');

  let role: 'admin' | 'user' = email.toLowerCase() === 'sahilnk0622@gmail.com' ? 'admin' : 'user';
  try {
    const adminDoc = await getDoc(doc(db, 'admins', uid));
    if (adminDoc.exists()) {
      role = 'admin';
    }
  } catch {
    // Non-admin user cannot read missing admin doc if not owner, or falls back safely
  }

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid,
        displayName: displayName.slice(0, 120) || 'University User',
        role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingRole = snap.data().role;
      if (existingRole === 'admin') role = 'admin';
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }

  try {
    const privSnap = await getDoc(privateRef);
    if (!privSnap.exists()) {
      await setDoc(privateRef, {
        uid,
        email: email.slice(0, 160),
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/info`);
  }

  return { uid, displayName, email, role };
}

export async function loadUserWorkspace(uid: string): Promise<UniverseDataset> {
  const loadCol = async (colName: string) => {
    try {
      const q = query(collection(db, colName), where('ownerId', '==', uid), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, colName);
    }
  };

  const [
    rawDepartments,
    rawStudents,
    rawFaculty,
    rawCourses,
    rawFacts,
    rawRules,
    rawQueries,
  ] = await Promise.all([
    loadCol('departments'),
    loadCol('students'),
    loadCol('faculty'),
    loadCol('courses'),
    loadCol('facts'),
    loadCol('inference_rules'),
    loadCol('query_history'),
  ]);

  const students: StudentRecord[] = rawStudents.map((d: Record<string, unknown>) => ({
    id: String(d.id),
    studentId: String(d.studentId),
    fullName: String(d.fullName),
    email: String(d.emailMasked || ''),
    encryptedEmail: String(d.encryptedEmail || ''),
    emailMasked: String(d.emailMasked || ''),
    departmentId: String(d.departmentId),
    departmentName: String(d.departmentName),
    yearOfStudy: Number(d.yearOfStudy || 1),
    semester: Number(d.semester || 1),
    ownerId: String(d.ownerId),
    createdAt: toIsoString(d.createdAt),
    updatedAt: toIsoString(d.updatedAt),
  }));

  const faculty: FacultyRecord[] = rawFaculty.map((d: Record<string, unknown>) => ({
    id: String(d.id),
    facultyId: String(d.facultyId),
    fullName: String(d.fullName),
    email: String(d.emailMasked || ''),
    encryptedEmail: String(d.encryptedEmail || ''),
    emailMasked: String(d.emailMasked || ''),
    departmentId: String(d.departmentId),
    departmentName: String(d.departmentName),
    designation: String(d.designation || 'Professor'),
    specialization: String(d.specialization || ''),
    ownerId: String(d.ownerId),
    createdAt: toIsoString(d.createdAt),
    updatedAt: toIsoString(d.updatedAt),
  }));

  // Decrypt AES-256-GCM emails on backend if authenticated
  const studentCiphertexts = students.map((s) => s.encryptedEmail).filter((c) => c.startsWith('v1:'));
  if (studentCiphertexts.length > 0) {
    try {
      const decrypted = await apiClient.decryptFields(studentCiphertexts);
      let idx = 0;
      for (const s of students) {
        if (s.encryptedEmail.startsWith('v1:')) {
          s.email = decrypted[idx++] || s.emailMasked;
        }
      }
    } catch {
      // Fall back to masked display if server restarted with ephemeral key
    }
  }

  const facultyCiphertexts = faculty.map((f) => f.encryptedEmail).filter((c) => c.startsWith('v1:'));
  if (facultyCiphertexts.length > 0) {
    try {
      const decrypted = await apiClient.decryptFields(facultyCiphertexts);
      let idx = 0;
      for (const f of faculty) {
        if (f.encryptedEmail.startsWith('v1:')) {
          f.email = decrypted[idx++] || f.emailMasked;
        }
      }
    } catch {
      // Fall back to masked display
    }
  }

  const departments: DepartmentRecord[] = rawDepartments.map((d: Record<string, unknown>) => ({
    id: String(d.id),
    departmentId: String(d.departmentId),
    departmentName: String(d.departmentName),
    departmentHeadId: String(d.departmentHeadId || ''),
    departmentHeadName: String(d.departmentHeadName || ''),
    description: String(d.description || ''),
    ownerId: String(d.ownerId),
    createdAt: toIsoString(d.createdAt),
    updatedAt: toIsoString(d.updatedAt),
  }));

  const courses: CourseRecord[] = rawCourses.map((d: Record<string, unknown>) => ({
    id: String(d.id),
    courseId: String(d.courseId),
    courseName: String(d.courseName),
    courseCode: String(d.courseCode),
    credits: Number(d.credits || 3),
    departmentId: String(d.departmentId),
    departmentName: String(d.departmentName),
    assignedFacultyId: String(d.assignedFacultyId || ''),
    assignedFacultyName: String(d.assignedFacultyName || ''),
    ownerId: String(d.ownerId),
    createdAt: toIsoString(d.createdAt),
    updatedAt: toIsoString(d.updatedAt),
  }));

  const facts: KnowledgeFact[] = rawFacts.map((d: Record<string, unknown>) => ({
    id: String(d.id),
    predicate: String(d.predicate),
    subjectId: String(d.subjectId),
    subjectLabel: String(d.subjectLabel),
    objectId: String(d.objectId),
    objectLabel: String(d.objectLabel),
    category: String(d.category),
    sourceEntity: String(d.sourceEntity),
    createdAt: toIsoString(d.createdAt),
  }));

  const rules: LogicalRule[] = rawRules.map((d: Record<string, unknown>) => ({
    id: String(d.id),
    ruleCode: String(d.ruleCode),
    name: String(d.name),
    description: String(d.description),
    conditions: Array.isArray(d.conditions) ? d.conditions.map(String) : [],
    conclusion: String(d.conclusion),
    enabled: Boolean(d.enabled),
    isSystemDefault: Boolean(d.isSystemDefault),
    createdAt: toIsoString(d.createdAt),
    updatedAt: toIsoString(d.updatedAt),
  }));

  const queryHistory: QueryHistoryRecord[] = rawQueries
    .map((d: Record<string, unknown>) => ({
      id: String(d.id),
      question: String(d.question),
      structuredQuery: String(d.structuredQuery),
      answer: String(d.answer),
      status: (d.status as QueryHistoryRecord['status']) || 'answered',
      reasoningMode: (d.reasoningMode as QueryHistoryRecord['reasoningMode']) || 'backward',
      supportingFactCount: Number(d.supportingFactCount || 0),
      appliedRuleCount: Number(d.appliedRuleCount || 0),
      ownerId: String(d.ownerId),
      createdAt: toIsoString(d.createdAt),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    students,
    faculty,
    departments,
    courses,
    facts,
    rules,
    queryHistory,
  };
}

export async function seedDemoDatasetToFirestore(
  uid: string,
  demo: UniverseDataset
): Promise<void> {
  const batch = writeBatch(db);

  // Encrypt all demo emails via server AES-256-GCM
  const studentEmails = demo.students.map((s) => s.email);
  const facultyEmails = demo.faculty.map((f) => f.email);
  const [encStudents, encFaculty] = await Promise.all([
    apiClient.encryptFields(studentEmails),
    apiClient.encryptFields(facultyEmails),
  ]);

  demo.departments.forEach((dept) => {
    const docId = `${uid}_${dept.departmentId}`;
    batch.set(doc(db, 'departments', docId), {
      departmentId: dept.departmentId,
      departmentName: dept.departmentName,
      departmentHeadId: dept.departmentHeadId,
      departmentHeadName: dept.departmentHeadName,
      description: dept.description,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  demo.students.forEach((student, idx) => {
    const docId = `${uid}_${student.studentId}`;
    batch.set(doc(db, 'students', docId), {
      studentId: student.studentId,
      fullName: student.fullName,
      encryptedEmail: encStudents[idx],
      emailMasked: student.emailMasked,
      departmentId: student.departmentId,
      departmentName: student.departmentName,
      yearOfStudy: student.yearOfStudy,
      semester: student.semester,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  demo.faculty.forEach((fac, idx) => {
    const docId = `${uid}_${fac.facultyId}`;
    batch.set(doc(db, 'faculty', docId), {
      facultyId: fac.facultyId,
      fullName: fac.fullName,
      encryptedEmail: encFaculty[idx],
      emailMasked: fac.emailMasked,
      departmentId: fac.departmentId,
      departmentName: fac.departmentName,
      designation: fac.designation,
      specialization: fac.specialization,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  demo.courses.forEach((course) => {
    const docId = `${uid}_${course.courseId}`;
    batch.set(doc(db, 'courses', docId), {
      courseId: course.courseId,
      courseName: course.courseName,
      courseCode: course.courseCode,
      credits: course.credits,
      departmentId: course.departmentId,
      departmentName: course.departmentName,
      assignedFacultyId: course.assignedFacultyId,
      assignedFacultyName: course.assignedFacultyName,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  demo.facts.forEach((fact) => {
    const docId = `${uid}_${fact.id}`;
    batch.set(doc(db, 'facts', docId), {
      predicate: fact.predicate,
      subjectId: fact.subjectId,
      subjectLabel: fact.subjectLabel,
      objectId: fact.objectId,
      objectLabel: fact.objectLabel,
      category: fact.category,
      sourceEntity: fact.sourceEntity,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
  });

  demo.rules.forEach((rule) => {
    const docId = `${uid}_${rule.id}`;
    batch.set(doc(db, 'inference_rules', docId), {
      ruleCode: rule.ruleCode,
      name: rule.name,
      description: rule.description,
      conditions: rule.conditions,
      conclusion: rule.conclusion,
      enabled: rule.enabled,
      isSystemDefault: rule.isSystemDefault,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batch_seed');
  }
}

export async function saveEntityDoc(
  collectionName: 'students' | 'faculty' | 'departments' | 'courses',
  docId: string,
  payload: Record<string, unknown>,
  isUpdate: boolean
): Promise<void> {
  const ref = doc(db, collectionName, docId);
  try {
    if (isUpdate) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      isUpdate ? OperationType.UPDATE : OperationType.CREATE,
      `${collectionName}/${docId}`
    );
  }
}

export async function deleteEntityDoc(
  collectionName: 'students' | 'faculty' | 'departments' | 'courses' | 'facts' | 'inference_rules' | 'query_history',
  docId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, collectionName, docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${docId}`);
  }
}

export async function saveFactDoc(
  docId: string,
  fact: Omit<KnowledgeFact, 'id' | 'createdAt'>,
  ownerId: string
): Promise<void> {
  try {
    await setDoc(doc(db, 'facts', docId), {
      predicate: fact.predicate,
      subjectId: fact.subjectId,
      subjectLabel: fact.subjectLabel,
      objectId: fact.objectId,
      objectLabel: fact.objectLabel,
      category: fact.category,
      sourceEntity: fact.sourceEntity,
      ownerId,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `facts/${docId}`);
  }
}

export async function saveRuleDoc(
  docId: string,
  payload: Record<string, unknown>,
  isUpdate: boolean
): Promise<void> {
  const ref = doc(db, 'inference_rules', docId);
  try {
    if (isUpdate) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      isUpdate ? OperationType.UPDATE : OperationType.CREATE,
      `inference_rules/${docId}`
    );
  }
}

export async function saveQueryHistoryDoc(
  docId: string,
  payload: Omit<QueryHistoryRecord, 'id' | 'createdAt'>
): Promise<void> {
  try {
    await setDoc(doc(db, 'query_history', docId), {
      ...payload,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `query_history/${docId}`);
  }
}
