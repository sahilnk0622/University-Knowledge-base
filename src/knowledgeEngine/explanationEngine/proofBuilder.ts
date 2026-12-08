export function buildNaturalFactStatement(
  predicate: string,
  subjectLabel: string,
  objectLabel: string
): string {
  switch (predicate.toLowerCase()) {
    case 'belongs_to':
      return `${subjectLabel} belongs to ${objectLabel}.`;
    case 'teaches':
      return `${subjectLabel} teaches ${objectLabel}.`;
    case 'enrolled_in':
      return `${subjectLabel} is enrolled in ${objectLabel}.`;
    case 'offers':
      return `${subjectLabel} offers ${objectLabel}.`;
    case 'heads':
      return `${subjectLabel} heads ${objectLabel}.`;
    case 'assigned_to':
      return `${subjectLabel} is assigned to ${objectLabel}.`;
    case 'course_available_to':
      return `${objectLabel} is available to ${subjectLabel}.`;
    case 'faculty_associated_with':
      return `${subjectLabel} is associated with ${objectLabel}.`;
    case 'department_head':
      return `${subjectLabel} is the head of ${objectLabel}.`;
    case 'student_department':
      return `${subjectLabel}'s department is ${objectLabel}.`;
    case 'responsible_faculty':
      return `${subjectLabel} is responsible for teaching ${objectLabel}.`;
    case 'department_course':
      return `${objectLabel} is available through ${subjectLabel}.`;
    default:
      return `${predicate}(${subjectLabel}, ${objectLabel}) holds.`;
  }
}
