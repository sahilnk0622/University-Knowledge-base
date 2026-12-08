import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../config/firebase';
import {
  DEMO_COURSES,
  DEMO_DEPARTMENTS,
  DEMO_FACULTY,
  DEMO_FACTS,
  DEMO_QUERY_HISTORY,
  DEMO_RULES,
  DEMO_STUDENTS,
} from '../config/demoDataset';
import { isValidEmail, isValidSlugId, maskEmail, sanitizeText, VALIDATION_LIMITS } from '../config/validation';
import {
  factSignature,
  runForwardChaining,
  validateRuleSyntax,
} from '../knowledgeEngine/engine';
import type {
  EntityReference,
  ForwardChainingResult,
  KnowledgeFact,
  LogicalRule,
  QueryAnswerResult,
} from '../knowledgeEngine/types';
import { apiClient } from '../services/apiClient';
import {
  deleteEntityDoc,
  ensureUserProfile,
  loadUserWorkspace,
  saveEntityDoc,
  saveFactDoc,
  saveQueryHistoryDoc,
  saveRuleDoc,
  seedDemoDatasetToFirestore,
} from '../services/firestoreService';
import type {
  CourseRecord,
  DepartmentRecord,
  FacultyRecord,
  QueryHistoryRecord,
  StudentRecord,
  UserProfile,
} from '../types/universe';
import { toSlugId } from '../utils/formatters';

export interface ActivityNotification {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  unread: boolean;
}

interface UniverseContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  isDemoMode: boolean;
  isLoadingData: boolean;
  isBusy: boolean;
  errorBanner: string | null;
  toastMessage: string | null;
  clearToast: () => void;
  clearError: () => void;

  students: StudentRecord[];
  faculty: FacultyRecord[];
  departments: DepartmentRecord[];
  courses: CourseRecord[];
  facts: KnowledgeFact[];
  rules: LogicalRule[];
  queryHistory: QueryHistoryRecord[];
  entities: EntityReference[];
  forwardResult: ForwardChainingResult;

  notifications: ActivityNotification[];
  markAllNotificationsRead: () => void;

  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  loadDemonstrationData: () => Promise<void>;

  addStudent: (input: {
    studentId?: string;
    fullName: string;
    email: string;
    departmentId: string;
    yearOfStudy: number;
    semester: number;
  }) => Promise<void>;
  updateStudent: (
    id: string,
    input: {
      fullName: string;
      email: string;
      departmentId: string;
      yearOfStudy: number;
      semester: number;
    }
  ) => Promise<void>;
  deleteStudent: (id: string) => Promise<void>;

  addFaculty: (input: {
    facultyId?: string;
    fullName: string;
    email: string;
    departmentId: string;
    designation: string;
    specialization: string;
  }) => Promise<void>;
  updateFaculty: (
    id: string,
    input: {
      fullName: string;
      email: string;
      departmentId: string;
      designation: string;
      specialization: string;
    }
  ) => Promise<void>;
  deleteFaculty: (id: string) => Promise<void>;

  addDepartment: (input: {
    departmentId?: string;
    departmentName: string;
    departmentHeadId: string;
    description: string;
  }) => Promise<void>;
  updateDepartment: (
    id: string,
    input: {
      departmentName: string;
      departmentHeadId: string;
      description: string;
    }
  ) => Promise<void>;
  deleteDepartment: (id: string) => Promise<void>;

  addCourse: (input: {
    courseId?: string;
    courseName: string;
    courseCode: string;
    credits: number;
    departmentId: string;
    assignedFacultyId: string;
  }) => Promise<void>;
  updateCourse: (
    id: string,
    input: {
      courseName: string;
      courseCode: string;
      credits: number;
      departmentId: string;
      assignedFacultyId: string;
    }
  ) => Promise<void>;
  deleteCourse: (id: string) => Promise<void>;

  addFact: (input: {
    predicate: string;
    subjectId: string;
    subjectLabel: string;
    objectId: string;
    objectLabel: string;
    category: string;
    sourceEntity: string;
  }) => Promise<void>;
  deleteFact: (factId: string) => Promise<void>;

  addRule: (input: {
    ruleCode: string;
    name: string;
    description: string;
    conditions: string[];
    conclusion: string;
    enabled: boolean;
  }) => Promise<void>;
  updateRule: (
    ruleId: string,
    input: {
      name: string;
      description: string;
      conditions: string[];
      conclusion: string;
      enabled: boolean;
    }
  ) => Promise<void>;
  toggleRule: (ruleId: string) => Promise<void>;
  deleteRule: (ruleId: string) => Promise<void>;

  executeNaturalQuery: (question: string) => Promise<QueryAnswerResult>;
}

const UniverseContext = createContext<UniverseContextValue | undefined>(undefined);

export const UniverseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [students, setStudents] = useState<StudentRecord[]>(DEMO_STUDENTS);
  const [faculty, setFaculty] = useState<FacultyRecord[]>(DEMO_FACULTY);
  const [departments, setDepartments] = useState<DepartmentRecord[]>(DEMO_DEPARTMENTS);
  const [courses, setCourses] = useState<CourseRecord[]>(DEMO_COURSES);
  const [facts, setFacts] = useState<KnowledgeFact[]>(DEMO_FACTS);
  const [rules, setRules] = useState<LogicalRule[]>(DEMO_RULES);
  const [queryHistory, setQueryHistory] = useState<QueryHistoryRecord[]>(DEMO_QUERY_HISTORY);

  const [notifications, setNotifications] = useState<ActivityNotification[]>([
    {
      id: 'init_1',
      title: 'Demonstration Knowledge Base Active',
      detail: 'Loaded 9 stored facts and 6 logical inference rules.',
      timestamp: new Date().toISOString(),
      unread: true,
    },
  ]);

  const isDemoMode = !firebaseUser;

  const pushNotification = useCallback((title: string, detail: string) => {
    setNotifications((prev) => [
      {
        id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title,
        detail,
        timestamp: new Date().toISOString(),
        unread: true,
      },
      ...prev.slice(0, 14),
    ]);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const clearToast = useCallback(() => setToastMessage(null), []);
  const clearError = useCallback(() => setErrorBanner(null), []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserProfile(null);
        setStudents(DEMO_STUDENTS);
        setFaculty(DEMO_FACULTY);
        setDepartments(DEMO_DEPARTMENTS);
        setCourses(DEMO_COURSES);
        setFacts(DEMO_FACTS);
        setRules(DEMO_RULES);
        setQueryHistory(DEMO_QUERY_HISTORY);
        setAuthReady(true);
        return;
      }

      setIsLoadingData(true);
      try {
        const profile = await ensureUserProfile(
          user.uid,
          user.displayName || user.email || 'University Member',
          user.email || ''
        );
        setUserProfile(profile);
        const dataset = await loadUserWorkspace(user.uid);
        setStudents(dataset.students);
        setFaculty(dataset.faculty);
        setDepartments(dataset.departments);
        setCourses(dataset.courses);
        setFacts(dataset.facts);
        setRules(dataset.rules.length > 0 ? dataset.rules : DEMO_RULES);
        setQueryHistory(dataset.queryHistory);
        pushNotification('Cloud Workspace Connected', `Signed in as ${profile.displayName} (${profile.role}).`);
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : 'Failed to load workspace.');
      } finally {
        setIsLoadingData(false);
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, [pushNotification]);

  const entities = useMemo<EntityReference[]>(() => {
    const list: EntityReference[] = [];
    for (const s of students) {
      list.push({ id: s.studentId, label: s.fullName, type: 'student' });
    }
    for (const f of faculty) {
      list.push({ id: f.facultyId, label: f.fullName, type: 'faculty' });
    }
    for (const d of departments) {
      list.push({ id: d.departmentId, label: d.departmentName, type: 'department' });
    }
    for (const c of courses) {
      list.push({ id: c.courseId, label: c.courseName, type: 'course' });
    }
    return list;
  }, [students, faculty, departments, courses]);

  const forwardResult = useMemo(() => {
    return runForwardChaining(facts, rules);
  }, [facts, rules]);

  const signInWithGoogle = useCallback(async () => {
    setErrorBanner(null);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in with Google.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Google Sign-In failed.');
    }
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    showToast('Signed out. Switched to Demonstration Sandbox.');
  }, [showToast]);

  const loadDemonstrationData = useCallback(async () => {
    setIsBusy(true);
    setErrorBanner(null);
    try {
      if (!firebaseUser) {
        setStudents(DEMO_STUDENTS);
        setFaculty(DEMO_FACULTY);
        setDepartments(DEMO_DEPARTMENTS);
        setCourses(DEMO_COURSES);
        setFacts(DEMO_FACTS);
        setRules(DEMO_RULES);
        setQueryHistory(DEMO_QUERY_HISTORY);
        showToast('Demonstration dataset reset.');
        pushNotification('Demo Reset', 'Restored sample university entities, facts, and rules.');
        return;
      }

      await seedDemoDatasetToFirestore(firebaseUser.uid, {
        students: DEMO_STUDENTS,
        faculty: DEMO_FACULTY,
        departments: DEMO_DEPARTMENTS,
        courses: DEMO_COURSES,
        facts: DEMO_FACTS,
        rules: DEMO_RULES,
        queryHistory: [],
      });
      const reloaded = await loadUserWorkspace(firebaseUser.uid);
      setStudents(reloaded.students);
      setFaculty(reloaded.faculty);
      setDepartments(reloaded.departments);
      setCourses(reloaded.courses);
      setFacts(reloaded.facts);
      setRules(reloaded.rules);
      setQueryHistory(reloaded.queryHistory);
      showToast('Demonstration dataset saved to Cloud Firestore.');
      pushNotification('Demo Dataset Seeded', 'All sample records encrypted and saved to Firestore.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to load demonstration data.');
    } finally {
      setIsBusy(false);
    }
  }, [firebaseUser, pushNotification, showToast]);

  // --- Helper to cascade-delete facts referencing a deleted entity ---
  const cascadeDeleteEntityFacts = useCallback(
    async (entitySlug: string) => {
      const orphaned = facts.filter(
        (f) => f.subjectId === entitySlug || f.objectId === entitySlug
      );
      if (orphaned.length === 0) return;

      if (firebaseUser) {
        await Promise.all(orphaned.map((f) => deleteEntityDoc('facts', f.id)));
      }
      const orphanIds = new Set(orphaned.map((f) => f.id));
      setFacts((prev) => prev.filter((f) => !orphanIds.has(f.id)));
    },
    [facts, firebaseUser]
  );

  // --- STUDENTS ---
  const addStudent = useCallback(
    async (input: {
      studentId?: string;
      fullName: string;
      email: string;
      departmentId: string;
      yearOfStudy: number;
      semester: number;
    }) => {
      const fullName = sanitizeText(input.fullName, VALIDATION_LIMITS.nameMaxLength);
      const email = input.email.trim();
      const studentId = toSlugId(input.studentId || fullName);
      const dept = departments.find((d) => d.departmentId === input.departmentId);

      if (!fullName || !isValidSlugId(studentId)) {
        throw new Error('Student name and valid ID are required.');
      }
      if (!isValidEmail(email)) {
        throw new Error('Please provide a valid university email address.');
      }
      if (!dept) {
        throw new Error('Please select a valid department.');
      }
      if (students.some((s) => s.studentId === studentId || s.email.toLowerCase() === email.toLowerCase())) {
        throw new Error(`Duplicate student: "${fullName}" or email already exists.`);
      }

      setIsBusy(true);
      try {
        const now = new Date().toISOString();
        const masked = maskEmail(email);
        let encryptedEmail = `demo_aes256gcm_${studentId}`;
        const ownerId = firebaseUser?.uid || 'demo';
        const docId = firebaseUser ? `${firebaseUser.uid}_${studentId}` : studentId;

        if (firebaseUser) {
          const [enc] = await apiClient.encryptFields([email]);
          encryptedEmail = enc;
          await saveEntityDoc(
            'students',
            docId,
            {
              studentId,
              fullName,
              encryptedEmail,
              emailMasked: masked,
              departmentId: dept.departmentId,
              departmentName: dept.departmentName,
              yearOfStudy: Number(input.yearOfStudy),
              semester: Number(input.semester),
              ownerId,
            },
            false
          );
        }

        const newRecord: StudentRecord = {
          id: docId,
          studentId,
          fullName,
          email,
          encryptedEmail,
          emailMasked: masked,
          departmentId: dept.departmentId,
          departmentName: dept.departmentName,
          yearOfStudy: Number(input.yearOfStudy),
          semester: Number(input.semester),
          ownerId,
          createdAt: now,
          updatedAt: now,
        };
        setStudents((prev) => [...prev, newRecord]);

        // Automatically establish belongs_to(student, department) fact if not present
        const sig = factSignature('belongs_to', studentId, dept.departmentId);
        if (!facts.some((f) => factSignature(f.predicate, f.subjectId, f.objectId) === sig)) {
          const factDocId = firebaseUser
            ? `${firebaseUser.uid}_fact_${Date.now()}_${studentId}`
            : `fact_${Date.now()}_${studentId}`;
          if (firebaseUser) {
            await saveFactDoc(
              factDocId,
              {
                predicate: 'belongs_to',
                subjectId: studentId,
                subjectLabel: fullName,
                objectId: dept.departmentId,
                objectLabel: dept.departmentName,
                category: 'Membership',
                sourceEntity: studentId,
              },
              firebaseUser.uid
            );
          }
          setFacts((prev) => [
            ...prev,
            {
              id: factDocId,
              predicate: 'belongs_to',
              subjectId: studentId,
              subjectLabel: fullName,
              objectId: dept.departmentId,
              objectLabel: dept.departmentName,
              category: 'Membership',
              sourceEntity: studentId,
              createdAt: now,
            },
          ]);
        }

        showToast(`Added student ${fullName}.`);
        pushNotification('Student Added', `${fullName} assigned to ${dept.departmentName}.`);
      } finally {
        setIsBusy(false);
      }
    },
    [departments, facts, firebaseUser, pushNotification, showToast, students]
  );

  const updateStudent = useCallback(
    async (
      id: string,
      input: {
        fullName: string;
        email: string;
        departmentId: string;
        yearOfStudy: number;
        semester: number;
      }
    ) => {
      const existing = students.find((s) => s.id === id);
      const dept = departments.find((d) => d.departmentId === input.departmentId);
      if (!existing || !dept) throw new Error('Student or department not found.');

      const fullName = sanitizeText(input.fullName, VALIDATION_LIMITS.nameMaxLength);
      const email = input.email.trim();
      if (!fullName || !isValidEmail(email)) {
        throw new Error('Valid name and email are required.');
      }

      setIsBusy(true);
      try {
        const masked = maskEmail(email);
        let encryptedEmail = existing.encryptedEmail;
        if (firebaseUser) {
          const [enc] = await apiClient.encryptFields([email]);
          encryptedEmail = enc;
          await saveEntityDoc(
            'students',
            id,
            {
              fullName,
              encryptedEmail,
              emailMasked: masked,
              departmentId: dept.departmentId,
              departmentName: dept.departmentName,
              yearOfStudy: Number(input.yearOfStudy),
              semester: Number(input.semester),
            },
            true
          );
        }

        const now = new Date().toISOString();
        setStudents((prev) =>
          prev.map((s) =>
            s.id === id
              ? {
                  ...s,
                  fullName,
                  email,
                  encryptedEmail,
                  emailMasked: masked,
                  departmentId: dept.departmentId,
                  departmentName: dept.departmentName,
                  yearOfStudy: Number(input.yearOfStudy),
                  semester: Number(input.semester),
                  updatedAt: now,
                }
              : s
          )
        );
        showToast(`Updated student ${fullName}.`);
      } finally {
        setIsBusy(false);
      }
    },
    [departments, firebaseUser, showToast, students]
  );

  const deleteStudent = useCallback(
    async (id: string) => {
      const target = students.find((s) => s.id === id);
      if (!target) return;
      setIsBusy(true);
      try {
        if (firebaseUser) {
          await deleteEntityDoc('students', id);
        }
        await cascadeDeleteEntityFacts(target.studentId);
        setStudents((prev) => prev.filter((s) => s.id !== id));
        showToast(`Removed student ${target.fullName} and associated facts.`);
      } finally {
        setIsBusy(false);
      }
    },
    [cascadeDeleteEntityFacts, firebaseUser, showToast, students]
  );

  // --- FACULTY ---
  const addFaculty = useCallback(
    async (input: {
      facultyId?: string;
      fullName: string;
      email: string;
      departmentId: string;
      designation: string;
      specialization: string;
    }) => {
      const fullName = sanitizeText(input.fullName, VALIDATION_LIMITS.nameMaxLength);
      const email = input.email.trim();
      const facultyId = toSlugId(input.facultyId || fullName);
      const dept = departments.find((d) => d.departmentId === input.departmentId);
      const designation = sanitizeText(input.designation, VALIDATION_LIMITS.nameMaxLength);
      const specialization = sanitizeText(input.specialization, VALIDATION_LIMITS.specializationMaxLength);

      if (!fullName || !isValidSlugId(facultyId) || !designation || !specialization) {
        throw new Error('All faculty fields are required.');
      }
      if (!isValidEmail(email)) {
        throw new Error('Please provide a valid email address.');
      }
      if (!dept) throw new Error('Please select a valid department.');
      if (faculty.some((f) => f.facultyId === facultyId || f.email.toLowerCase() === email.toLowerCase())) {
        throw new Error(`Duplicate faculty member "${fullName}" or email already exists.`);
      }

      setIsBusy(true);
      try {
        const now = new Date().toISOString();
        const masked = maskEmail(email);
        let encryptedEmail = `demo_aes256gcm_${facultyId}`;
        const ownerId = firebaseUser?.uid || 'demo';
        const docId = firebaseUser ? `${firebaseUser.uid}_${facultyId}` : facultyId;

        if (firebaseUser) {
          const [enc] = await apiClient.encryptFields([email]);
          encryptedEmail = enc;
          await saveEntityDoc(
            'faculty',
            docId,
            {
              facultyId,
              fullName,
              encryptedEmail,
              emailMasked: masked,
              departmentId: dept.departmentId,
              departmentName: dept.departmentName,
              designation,
              specialization,
              ownerId,
            },
            false
          );
        }

        setFaculty((prev) => [
          ...prev,
          {
            id: docId,
            facultyId,
            fullName,
            email,
            encryptedEmail,
            emailMasked: masked,
            departmentId: dept.departmentId,
            departmentName: dept.departmentName,
            designation,
            specialization,
            ownerId,
            createdAt: now,
            updatedAt: now,
          },
        ]);

        // Also record assigned_to(faculty, dept) fact
        const sig = factSignature('assigned_to', facultyId, dept.departmentId);
        if (!facts.some((f) => factSignature(f.predicate, f.subjectId, f.objectId) === sig)) {
          const factDocId = firebaseUser
            ? `${firebaseUser.uid}_fact_${Date.now()}_${facultyId}`
            : `fact_${Date.now()}_${facultyId}`;
          if (firebaseUser) {
            await saveFactDoc(
              factDocId,
              {
                predicate: 'assigned_to',
                subjectId: facultyId,
                subjectLabel: fullName,
                objectId: dept.departmentId,
                objectLabel: dept.departmentName,
                category: 'Affiliation',
                sourceEntity: facultyId,
              },
              firebaseUser.uid
            );
          }
          setFacts((prev) => [
            ...prev,
            {
              id: factDocId,
              predicate: 'assigned_to',
              subjectId: facultyId,
              subjectLabel: fullName,
              objectId: dept.departmentId,
              objectLabel: dept.departmentName,
              category: 'Affiliation',
              sourceEntity: facultyId,
              createdAt: now,
            },
          ]);
        }

        showToast(`Added faculty member ${fullName}.`);
        pushNotification('Faculty Added', `${fullName} joined ${dept.departmentName}.`);
      } finally {
        setIsBusy(false);
      }
    },
    [departments, faculty, facts, firebaseUser, pushNotification, showToast]
  );

  const updateFaculty = useCallback(
    async (
      id: string,
      input: {
        fullName: string;
        email: string;
        departmentId: string;
        designation: string;
        specialization: string;
      }
    ) => {
      const existing = faculty.find((f) => f.id === id);
      const dept = departments.find((d) => d.departmentId === input.departmentId);
      if (!existing || !dept) throw new Error('Faculty or department not found.');

      const fullName = sanitizeText(input.fullName, VALIDATION_LIMITS.nameMaxLength);
      const email = input.email.trim();
      const designation = sanitizeText(input.designation, VALIDATION_LIMITS.nameMaxLength);
      const specialization = sanitizeText(input.specialization, VALIDATION_LIMITS.specializationMaxLength);
      if (!fullName || !isValidEmail(email) || !designation || !specialization) {
        throw new Error('All faculty fields must be valid.');
      }

      setIsBusy(true);
      try {
        const masked = maskEmail(email);
        let encryptedEmail = existing.encryptedEmail;
        if (firebaseUser) {
          const [enc] = await apiClient.encryptFields([email]);
          encryptedEmail = enc;
          await saveEntityDoc(
            'faculty',
            id,
            {
              fullName,
              encryptedEmail,
              emailMasked: masked,
              departmentId: dept.departmentId,
              departmentName: dept.departmentName,
              designation,
              specialization,
            },
            true
          );
        }

        setFaculty((prev) =>
          prev.map((f) =>
            f.id === id
              ? {
                  ...f,
                  fullName,
                  email,
                  encryptedEmail,
                  emailMasked: masked,
                  departmentId: dept.departmentId,
                  departmentName: dept.departmentName,
                  designation,
                  specialization,
                  updatedAt: new Date().toISOString(),
                }
              : f
          )
        );
        showToast(`Updated faculty member ${fullName}.`);
      } finally {
        setIsBusy(false);
      }
    },
    [departments, faculty, firebaseUser, showToast]
  );

  const deleteFaculty = useCallback(
    async (id: string) => {
      const target = faculty.find((f) => f.id === id);
      if (!target) return;
      setIsBusy(true);
      try {
        if (firebaseUser) {
          await deleteEntityDoc('faculty', id);
        }
        await cascadeDeleteEntityFacts(target.facultyId);
        setFaculty((prev) => prev.filter((f) => f.id !== id));
        showToast(`Removed faculty member ${target.fullName} and associated facts.`);
      } finally {
        setIsBusy(false);
      }
    },
    [cascadeDeleteEntityFacts, faculty, firebaseUser, showToast]
  );

  // --- DEPARTMENTS ---
  const addDepartment = useCallback(
    async (input: {
      departmentId?: string;
      departmentName: string;
      departmentHeadId: string;
      description: string;
    }) => {
      const departmentName = sanitizeText(input.departmentName, VALIDATION_LIMITS.nameMaxLength);
      const departmentId = toSlugId(input.departmentId || departmentName);
      const description = sanitizeText(input.description, VALIDATION_LIMITS.descriptionMaxLength);
      const head = faculty.find((f) => f.facultyId === input.departmentHeadId);

      if (!departmentName || !isValidSlugId(departmentId) || !description) {
        throw new Error('Department name, ID, and description are required.');
      }
      if (departments.some((d) => d.departmentId === departmentId || d.departmentName.toLowerCase() === departmentName.toLowerCase())) {
        throw new Error(`Department "${departmentName}" already exists.`);
      }

      setIsBusy(true);
      try {
        const now = new Date().toISOString();
        const ownerId = firebaseUser?.uid || 'demo';
        const docId = firebaseUser ? `${firebaseUser.uid}_${departmentId}` : departmentId;

        if (firebaseUser) {
          await saveEntityDoc(
            'departments',
            docId,
            {
              departmentId,
              departmentName,
              departmentHeadId: head?.facultyId || '',
              departmentHeadName: head?.fullName || '',
              description,
              ownerId,
            },
            false
          );
        }

        setDepartments((prev) => [
          ...prev,
          {
            id: docId,
            departmentId,
            departmentName,
            departmentHeadId: head?.facultyId || '',
            departmentHeadName: head?.fullName || '',
            description,
            ownerId,
            createdAt: now,
            updatedAt: now,
          },
        ]);

        if (head) {
          const sig = factSignature('heads', head.facultyId, departmentId);
          if (!facts.some((f) => factSignature(f.predicate, f.subjectId, f.objectId) === sig)) {
            const factDocId = firebaseUser
              ? `${firebaseUser.uid}_fact_${Date.now()}_${departmentId}`
              : `fact_${Date.now()}_${departmentId}`;
            if (firebaseUser) {
              await saveFactDoc(
                factDocId,
                {
                  predicate: 'heads',
                  subjectId: head.facultyId,
                  subjectLabel: head.fullName,
                  objectId: departmentId,
                  objectLabel: departmentName,
                  category: 'Leadership',
                  sourceEntity: head.facultyId,
                },
                firebaseUser.uid
              );
            }
            setFacts((prev) => [
              ...prev,
              {
                id: factDocId,
                predicate: 'heads',
                subjectId: head.facultyId,
                subjectLabel: head.fullName,
                objectId: departmentId,
                objectLabel: departmentName,
                category: 'Leadership',
                sourceEntity: head.facultyId,
                createdAt: now,
              },
            ]);
          }
        }

        showToast(`Created department ${departmentName}.`);
        pushNotification('Department Created', `${departmentName} added to university schema.`);
      } finally {
        setIsBusy(false);
      }
    },
    [departments, facts, faculty, firebaseUser, pushNotification, showToast]
  );

  const updateDepartment = useCallback(
    async (
      id: string,
      input: {
        departmentName: string;
        departmentHeadId: string;
        description: string;
      }
    ) => {
      const existing = departments.find((d) => d.id === id);
      if (!existing) throw new Error('Department not found.');
      const departmentName = sanitizeText(input.departmentName, VALIDATION_LIMITS.nameMaxLength);
      const description = sanitizeText(input.description, VALIDATION_LIMITS.descriptionMaxLength);
      const head = faculty.find((f) => f.facultyId === input.departmentHeadId);
      if (!departmentName || !description) throw new Error('Department name and description are required.');

      setIsBusy(true);
      try {
        if (firebaseUser) {
          await saveEntityDoc(
            'departments',
            id,
            {
              departmentName,
              departmentHeadId: head?.facultyId || '',
              departmentHeadName: head?.fullName || '',
              description,
            },
            true
          );
        }
        setDepartments((prev) =>
          prev.map((d) =>
            d.id === id
              ? {
                  ...d,
                  departmentName,
                  departmentHeadId: head?.facultyId || '',
                  departmentHeadName: head?.fullName || '',
                  description,
                  updatedAt: new Date().toISOString(),
                }
              : d
          )
        );
        showToast(`Updated department ${departmentName}.`);
      } finally {
        setIsBusy(false);
      }
    },
    [departments, faculty, firebaseUser, showToast]
  );

  const deleteDepartment = useCallback(
    async (id: string) => {
      const target = departments.find((d) => d.id === id);
      if (!target) return;
      setIsBusy(true);
      try {
        if (firebaseUser) {
          await deleteEntityDoc('departments', id);
        }
        await cascadeDeleteEntityFacts(target.departmentId);
        setDepartments((prev) => prev.filter((d) => d.id !== id));
        showToast(`Removed department ${target.departmentName} and associated facts.`);
      } finally {
        setIsBusy(false);
      }
    },
    [cascadeDeleteEntityFacts, departments, firebaseUser, showToast]
  );

  // --- COURSES ---
  const addCourse = useCallback(
    async (input: {
      courseId?: string;
      courseName: string;
      courseCode: string;
      credits: number;
      departmentId: string;
      assignedFacultyId: string;
    }) => {
      const courseName = sanitizeText(input.courseName, VALIDATION_LIMITS.nameMaxLength);
      const courseCode = sanitizeText(input.courseCode.toUpperCase(), VALIDATION_LIMITS.courseCodeMaxLength);
      const courseId = toSlugId(input.courseId || courseName);
      const dept = departments.find((d) => d.departmentId === input.departmentId);
      const fac = faculty.find((f) => f.facultyId === input.assignedFacultyId);

      if (!courseName || !isValidSlugId(courseId) || !isValidSlugId(courseCode, 32)) {
        throw new Error('Course name, ID, and valid alphanumeric course code are required.');
      }
      if (!dept) throw new Error('Please select a valid department.');
      if (courses.some((c) => c.courseId === courseId || c.courseCode.toLowerCase() === courseCode.toLowerCase())) {
        throw new Error(`Course "${courseName}" or code "${courseCode}" already exists.`);
      }

      setIsBusy(true);
      try {
        const now = new Date().toISOString();
        const ownerId = firebaseUser?.uid || 'demo';
        const docId = firebaseUser ? `${firebaseUser.uid}_${courseId}` : courseId;

        if (firebaseUser) {
          await saveEntityDoc(
            'courses',
            docId,
            {
              courseId,
              courseName,
              courseCode,
              credits: Number(input.credits),
              departmentId: dept.departmentId,
              departmentName: dept.departmentName,
              assignedFacultyId: fac?.facultyId || '',
              assignedFacultyName: fac?.fullName || '',
              ownerId,
            },
            false
          );
        }

        setCourses((prev) => [
          ...prev,
          {
            id: docId,
            courseId,
            courseName,
            courseCode,
            credits: Number(input.credits),
            departmentId: dept.departmentId,
            departmentName: dept.departmentName,
            assignedFacultyId: fac?.facultyId || '',
            assignedFacultyName: fac?.fullName || '',
            ownerId,
            createdAt: now,
            updatedAt: now,
          },
        ]);

        // Auto-register offers(dept, course) and teaches(faculty, course) facts
        const newFactsToAdd: Omit<KnowledgeFact, 'id' | 'createdAt'>[] = [
          {
            predicate: 'offers',
            subjectId: dept.departmentId,
            subjectLabel: dept.departmentName,
            objectId: courseId,
            objectLabel: courseName,
            category: 'Curriculum',
            sourceEntity: dept.departmentId,
          },
        ];
        if (fac) {
          newFactsToAdd.push({
            predicate: 'teaches',
            subjectId: fac.facultyId,
            subjectLabel: fac.fullName,
            objectId: courseId,
            objectLabel: courseName,
            category: 'Teaching',
            sourceEntity: fac.facultyId,
          });
        }

        for (const nf of newFactsToAdd) {
          const sig = factSignature(nf.predicate, nf.subjectId, nf.objectId);
          if (!facts.some((f) => factSignature(f.predicate, f.subjectId, f.objectId) === sig)) {
            const factDocId = firebaseUser
              ? `${firebaseUser.uid}_fact_${Date.now()}_${nf.predicate}_${nf.objectId}`
              : `fact_${Date.now()}_${nf.predicate}_${nf.objectId}`;
            if (firebaseUser) {
              await saveFactDoc(factDocId, nf, firebaseUser.uid);
            }
            setFacts((prev) => [...prev, { ...nf, id: factDocId, createdAt: now }]);
          }
        }

        showToast(`Added course ${courseName}.`);
        pushNotification('Course Added', `${courseName} (${courseCode}) linked to ${dept.departmentName}.`);
      } finally {
        setIsBusy(false);
      }
    },
    [courses, departments, facts, faculty, firebaseUser, pushNotification, showToast]
  );

  const updateCourse = useCallback(
    async (
      id: string,
      input: {
        courseName: string;
        courseCode: string;
        credits: number;
        departmentId: string;
        assignedFacultyId: string;
      }
    ) => {
      const existing = courses.find((c) => c.id === id);
      const dept = departments.find((d) => d.departmentId === input.departmentId);
      const fac = faculty.find((f) => f.facultyId === input.assignedFacultyId);
      if (!existing || !dept) throw new Error('Course or department not found.');

      const courseName = sanitizeText(input.courseName, VALIDATION_LIMITS.nameMaxLength);
      const courseCode = sanitizeText(input.courseCode.toUpperCase(), VALIDATION_LIMITS.courseCodeMaxLength);
      if (!courseName || !isValidSlugId(courseCode, 32)) {
        throw new Error('Valid course name and alphanumeric code are required.');
      }

      setIsBusy(true);
      try {
        if (firebaseUser) {
          await saveEntityDoc(
            'courses',
            id,
            {
              courseName,
              courseCode,
              credits: Number(input.credits),
              departmentId: dept.departmentId,
              departmentName: dept.departmentName,
              assignedFacultyId: fac?.facultyId || '',
              assignedFacultyName: fac?.fullName || '',
            },
            true
          );
        }
        setCourses((prev) =>
          prev.map((c) =>
            c.id === id
              ? {
                  ...c,
                  courseName,
                  courseCode,
                  credits: Number(input.credits),
                  departmentId: dept.departmentId,
                  departmentName: dept.departmentName,
                  assignedFacultyId: fac?.facultyId || '',
                  assignedFacultyName: fac?.fullName || '',
                  updatedAt: new Date().toISOString(),
                }
              : c
          )
        );
        showToast(`Updated course ${courseName}.`);
      } finally {
        setIsBusy(false);
      }
    },
    [courses, departments, faculty, firebaseUser, showToast]
  );

  const deleteCourse = useCallback(
    async (id: string) => {
      const target = courses.find((c) => c.id === id);
      if (!target) return;
      setIsBusy(true);
      try {
        if (firebaseUser) {
          await deleteEntityDoc('courses', id);
        }
        await cascadeDeleteEntityFacts(target.courseId);
        setCourses((prev) => prev.filter((c) => c.id !== id));
        showToast(`Removed course ${target.courseName} and associated facts.`);
      } finally {
        setIsBusy(false);
      }
    },
    [cascadeDeleteEntityFacts, courses, firebaseUser, showToast]
  );

  // --- FACTS / RELATIONSHIPS ---
  const addFact = useCallback(
    async (input: {
      predicate: string;
      subjectId: string;
      subjectLabel: string;
      objectId: string;
      objectLabel: string;
      category: string;
      sourceEntity: string;
    }) => {
      const sig = factSignature(input.predicate, input.subjectId, input.objectId);
      if (facts.some((f) => factSignature(f.predicate, f.subjectId, f.objectId) === sig)) {
        throw new Error(
          `Fact ${input.predicate}(${input.subjectLabel}, ${input.objectLabel}) already exists in the knowledge base.`
        );
      }
      setIsBusy(true);
      try {
        const now = new Date().toISOString();
        const factDocId = firebaseUser
          ? `${firebaseUser.uid}_fact_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
          : `fact_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

        if (firebaseUser) {
          await saveFactDoc(factDocId, input, firebaseUser.uid);
        }
        setFacts((prev) => [...prev, { ...input, id: factDocId, createdAt: now }]);
        showToast(`Stored fact ${input.predicate}(${input.subjectLabel}, ${input.objectLabel}).`);
        pushNotification(
          'Relationship Added',
          `${input.predicate}(${input.subjectLabel}, ${input.objectLabel}) stored.`
        );
      } finally {
        setIsBusy(false);
      }
    },
    [facts, firebaseUser, pushNotification, showToast]
  );

  const deleteFact = useCallback(
    async (factId: string) => {
      const target = facts.find((f) => f.id === factId);
      if (!target) return;
      setIsBusy(true);
      try {
        if (firebaseUser) {
          await deleteEntityDoc('facts', factId);
        }
        setFacts((prev) => prev.filter((f) => f.id !== factId));
        showToast(`Deleted fact ${target.predicate}(${target.subjectLabel}, ${target.objectLabel}).`);
      } finally {
        setIsBusy(false);
      }
    },
    [facts, firebaseUser, showToast]
  );

  // --- LOGICAL RULES ---
  const addRule = useCallback(
    async (input: {
      ruleCode: string;
      name: string;
      description: string;
      conditions: string[];
      conclusion: string;
      enabled: boolean;
    }) => {
      const ruleCode = sanitizeText(input.ruleCode.toUpperCase(), 32);
      const name = sanitizeText(input.name, VALIDATION_LIMITS.nameMaxLength);
      const description = sanitizeText(input.description, VALIDATION_LIMITS.ruleDescriptionMaxLength);
      const syntax = validateRuleSyntax(input.conditions, input.conclusion);
      if (!syntax.valid) throw new Error(syntax.error);
      if (!isValidSlugId(ruleCode, 32) || !name || !description) {
        throw new Error('Rule code, name, and description are required.');
      }
      if (rules.some((r) => r.ruleCode === ruleCode)) {
        throw new Error(`Rule code "${ruleCode}" already exists.`);
      }

      setIsBusy(true);
      try {
        const now = new Date().toISOString();
        const docId = firebaseUser
          ? `${firebaseUser.uid}_${ruleCode.toLowerCase()}`
          : ruleCode.toLowerCase();

        if (firebaseUser) {
          await saveRuleDoc(
            docId,
            {
              ruleCode,
              name,
              description,
              conditions: input.conditions,
              conclusion: input.conclusion,
              enabled: input.enabled,
              isSystemDefault: false,
              ownerId: firebaseUser.uid,
            },
            false
          );
        }

        setRules((prev) => [
          ...prev,
          {
            id: docId,
            ruleCode,
            name,
            description,
            conditions: input.conditions,
            conclusion: input.conclusion,
            enabled: input.enabled,
            isSystemDefault: false,
            createdAt: now,
            updatedAt: now,
          },
        ]);
        showToast(`Created inference rule ${ruleCode}.`);
        pushNotification('Rule Added', `${ruleCode} – ${name} added to inference engine.`);
      } finally {
        setIsBusy(false);
      }
    },
    [firebaseUser, pushNotification, rules, showToast]
  );

  const updateRule = useCallback(
    async (
      ruleId: string,
      input: {
        name: string;
        description: string;
        conditions: string[];
        conclusion: string;
        enabled: boolean;
      }
    ) => {
      const existing = rules.find((r) => r.id === ruleId);
      if (!existing) throw new Error('Rule not found.');
      const syntax = validateRuleSyntax(input.conditions, input.conclusion);
      if (!syntax.valid) throw new Error(syntax.error);

      const name = sanitizeText(input.name, VALIDATION_LIMITS.nameMaxLength);
      const description = sanitizeText(input.description, VALIDATION_LIMITS.ruleDescriptionMaxLength);
      if (!name || !description) throw new Error('Rule name and description are required.');

      setIsBusy(true);
      try {
        if (firebaseUser) {
          await saveRuleDoc(
            ruleId,
            {
              name,
              description,
              conditions: input.conditions,
              conclusion: input.conclusion,
              enabled: input.enabled,
            },
            true
          );
        }
        setRules((prev) =>
          prev.map((r) =>
            r.id === ruleId
              ? {
                  ...r,
                  name,
                  description,
                  conditions: input.conditions,
                  conclusion: input.conclusion,
                  enabled: input.enabled,
                  updatedAt: new Date().toISOString(),
                }
              : r
          )
        );
        showToast(`Updated rule ${existing.ruleCode}.`);
      } finally {
        setIsBusy(false);
      }
    },
    [firebaseUser, rules, showToast]
  );

  const toggleRule = useCallback(
    async (ruleId: string) => {
      const target = rules.find((r) => r.id === ruleId);
      if (!target) return;
      const nextEnabled = !target.enabled;
      if (firebaseUser) {
        await saveRuleDoc(ruleId, { enabled: nextEnabled }, true);
      }
      setRules((prev) =>
        prev.map((r) =>
          r.id === ruleId
            ? { ...r, enabled: nextEnabled, updatedAt: new Date().toISOString() }
            : r
        )
      );
      showToast(`${target.ruleCode} ${nextEnabled ? 'enabled' : 'disabled'}.`);
    },
    [firebaseUser, rules, showToast]
  );

  const deleteRule = useCallback(
    async (ruleId: string) => {
      const target = rules.find((r) => r.id === ruleId);
      if (!target) return;
      if (firebaseUser) {
        await deleteEntityDoc('inference_rules', ruleId);
      }
      setRules((prev) => prev.filter((r) => r.id !== ruleId));
      showToast(`Deleted rule ${target.ruleCode}.`);
    },
    [firebaseUser, rules, showToast]
  );

  // --- QUERY EXECUTION ---
  const executeNaturalQuery = useCallback(
    async (question: string): Promise<QueryAnswerResult> => {
      const result = await apiClient.runNaturalQuery(question, entities, facts, rules);
      const now = new Date().toISOString();
      const ownerId = firebaseUser?.uid || 'demo';
      const docId = firebaseUser
        ? `${firebaseUser.uid}_qh_${Date.now()}`
        : `qh_${Date.now()}`;

      const record: QueryHistoryRecord = {
        id: docId,
        question: result.question.slice(0, 300),
        structuredQuery: result.structuredQuery.slice(0, 300),
        answer: result.answer.slice(0, 1000),
        status: result.status,
        reasoningMode: result.reasoningMode,
        supportingFactCount: result.supportingFacts.length,
        appliedRuleCount: result.appliedRules.length,
        ownerId,
        createdAt: now,
      };

      if (firebaseUser) {
        await saveQueryHistoryDoc(docId, {
          question: record.question,
          structuredQuery: record.structuredQuery,
          answer: record.answer,
          status: record.status,
          reasoningMode: record.reasoningMode,
          supportingFactCount: record.supportingFactCount,
          appliedRuleCount: record.appliedRuleCount,
          ownerId,
        });
      }

      setQueryHistory((prev) => [record, ...prev.slice(0, 49)]);
      pushNotification(
        'Query Executed',
        `"${record.question}" (${record.supportingFactCount} supporting facts)`
      );
      return result;
    },
    [entities, facts, firebaseUser, pushNotification, rules]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  }, []);

  const value: UniverseContextValue = {
    authReady,
    firebaseUser,
    userProfile,
    isDemoMode,
    isLoadingData,
    isBusy,
    errorBanner,
    toastMessage,
    clearToast,
    clearError,
    students,
    faculty,
    departments,
    courses,
    facts,
    rules,
    queryHistory,
    entities,
    forwardResult,
    notifications,
    markAllNotificationsRead,
    signInWithGoogle,
    signOutUser,
    loadDemonstrationData,
    addStudent,
    updateStudent,
    deleteStudent,
    addFaculty,
    updateFaculty,
    deleteFaculty,
    addDepartment,
    updateDepartment,
    deleteDepartment,
    addCourse,
    updateCourse,
    deleteCourse,
    addFact,
    deleteFact,
    addRule,
    updateRule,
    toggleRule,
    deleteRule,
    executeNaturalQuery,
  };

  return <UniverseContext.Provider value={value}>{children}</UniverseContext.Provider>;
};

export function useUniverse(): UniverseContextValue {
  const ctx = useContext(UniverseContext);
  if (!ctx) {
    throw new Error('useUniverse must be used inside UniverseProvider');
  }
  return ctx;
}
