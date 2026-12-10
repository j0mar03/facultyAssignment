import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Typography,
  Button,
  Card,
  CardContent,
  Grid,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Paper,
  IconButton,
  Alert,
  CircularProgress,
  Autocomplete,
  FormControl,
  InputLabel,
  Select,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  Tabs,
  Tab,
  Tooltip,
  FormControlLabel,
  Switch,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  ContentCopy as CopyIcon,
  Check as CheckIcon,
  Warning as WarningIcon,
  Schedule as ScheduleIcon,
  AccessTime as TimeIcon,
  Link as LinkIcon,
} from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import {
  getAssignments,
  createAssignment,
  validateAssignment,
  approveAssignment,
  updateAssignment,
  deleteAssignment,
  generateProposedAssignments,
  getMissingCurriculumSubjects,
  getFaculty,
  getCourses,
  getRooms,
} from '../services/api';
import { sectionService, Section as SectionRecord } from '../services/sectionService';
import ConfirmDialog from '../components/ConfirmDialog';
import { useTerm } from '../context/TermContext';
import toast from 'react-hot-toast';

interface Assignment {
  id: string;
  facultyId: string;
  courseId: string;
  sectionId?: string;
  faculty?: Faculty;
  course?: Course;
  sectionEntity?: {
    id: string;
    sectionCode: string;
    room?: string;
    status: string;
  };
  type: 'Regular' | 'Extra' | 'OJT' | 'Seminar';
  isSubstitution?: boolean;
  status: 'Proposed' | 'Approved' | 'Active' | 'Completed';
  timeSlot: {
    dayOfWeek: number;
    startTime: string;
    endTime: string;
  };
  semester: string;
  academicYear: string;
  section?: string;
  room?: string;
  creditHours: number;
  contactHours: number;
  lectureHours?: number;
  laboratoryHours?: number;
  approvedBy?: string;
  approvedAt?: string;
  notes?: string;
}

interface Faculty {
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  type: 'Regular' | 'PartTime' | 'Temporary' | 'Designee' | 'AdminFaculty' | 'FullTimePartTime';
  department: string;
  currentRegularLoad: number;
  currentExtraLoad: number;
  consecutiveLowRatings: number;
}

interface Course {
  id: string;
  code: string;
  name: string;
  credits: number;
  contactHours: number;
  lectureHours?: number;
  laboratoryHours?: number;
  program: string;
  department: string;
  semester: string;
  academicYear: string;
  requiresNightSection: boolean;
}

interface AssignmentFormData {
  facultyId: string;
  courseId: string;
  type: 'Regular' | 'Extra' | 'Temporary' | 'OJT' | 'Seminar';
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  semester: string;
  academicYear: string;
  section?: string;
  room?: string;
  lectureHours?: number;
  laboratoryHours?: number;
  notes?: string;
}

const Assignments: React.FC = () => {
  const { term } = useTerm();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [faculty, setFaculty] = useState<Faculty[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [sections, setSections] = useState<SectionRecord[]>([]);
  const [rooms, setRooms] = useState<Array<{ id: string; code: string; name?: string; type?: string; capacity?: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [validationResult, setValidationResult] = useState<any>(null);
  const [selectedFaculty, setSelectedFaculty] = useState<Faculty | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [referenceAssignments, setReferenceAssignments] = useState<Assignment[]>([]);
  const [referenceNotice, setReferenceNotice] = useState<string>('');
  const [generatingProposed, setGeneratingProposed] = useState(false);
  const [submittingCreate, setSubmittingCreate] = useState(false);
  const [isServicingSubject, setIsServicingSubject] = useState(false);
  const skipReferenceFillRef = useRef(false);
  const [dialogError, setDialogError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [additionalTimeSlots, setAdditionalTimeSlots] = useState<Array<{ dayOfWeek: number; startTime: string; endTime: string }>>([]);
  const [editAdditionalTimeSlots, setEditAdditionalTimeSlots] = useState<Array<{ dayOfWeek: number; startTime: string; endTime: string }>>([]);
  const [filters, setFilters] = useState({
    semester: term.semester,
    academicYear: term.academicYear,
  });

  useEffect(() => {
    setFilters({ semester: term.semester, academicYear: term.academicYear });
  }, [term.semester, term.academicYear]);
  const [yearLevelFilter, setYearLevelFilter] = useState<string>('All');
  const [roomAssignments, setRoomAssignments] = useState<Assignment[]>([]);
  const [roomSections, setRoomSections] = useState<any[]>([]);
  const [missingCurriculumSections, setMissingCurriculumSections] = useState<any[]>([]);
  const [showMissingSubjects, setShowMissingSubjects] = useState<boolean>(true);
  const [programFilter, setProgramFilter] = useState<string>('All');
  const [courseFilter, setCourseFilter] = useState<string>('All');
  const [sectionFilter, setSectionFilter] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'table' | 'week'>('table');
  const [sortBy, setSortBy] = useState<'faculty' | 'course' | 'section' | 'type' | 'schedule' | 'room' | 'hours' | 'status'>('status');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const handleSort = (field: typeof sortBy) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; closeEditDialog: boolean } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [approveErrorDialog, setApproveErrorDialog] = useState<{
    title: string;
    message: string;
    assignmentLabel?: string;
  } | null>(null);
  
  const { control, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<AssignmentFormData>({
    defaultValues: {
      facultyId: '',
      courseId: '',
      type: 'Regular',
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '12:00',
      semester: 'First',
      academicYear: '2025-2026',
      section: '',
      room: 'TBA',
      notes: '',
    },
  });
  
  const watchedFacultyId = watch('facultyId');
  const watchedCourseId = watch('courseId');
  const watchedType = watch('type');
  const watchedDayOfWeek = watch('dayOfWeek');
  const watchedStartTime = watch('startTime');
  const watchedEndTime = watch('endTime');
  const watchedSemester = watch('semester');
  const watchedAcademicYear = watch('academicYear');
  const watchedRoom = watch('room');

  const getPreviousAcademicYear = (academicYear?: string): string | null => {
    if (!academicYear) return null;
    const match = academicYear.match(/^(\d{4})-(\d{4})$/);
    if (!match) return null;
    return `${Number(match[1]) - 1}-${Number(match[2]) - 1}`;
  };

  const getCourseRequiredHours = (course?: Course | null): number => {
    if (!course) return 0;
    const contact = Number(course.contactHours || 0);
    if (contact > 0) return contact;
    return Number(course.lectureHours || 0) + Number(course.laboratoryHours || 0);
  };

  const getDurationHours = (startTime?: string, endTime?: string): number => {
    if (!startTime || !endTime) return 0;
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    return ((eh * 60 + em) - (sh * 60 + sm)) / 60;
  };

  const addHoursToTime = (startTime: string, hours: number): string => {
    const [sh, sm] = startTime.split(':').map(Number);
    const totalMinutes = Math.min(21 * 60, sh * 60 + sm + Math.round(hours * 60));
    const eh = Math.floor(totalMinutes / 60);
    const em = totalMinutes % 60;
    return `${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`;
  };

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const shortDayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const getConnectedSlots = (target: Assignment) => {
    const courseKey = target.courseId || target.course?.code;
    const sectionKey = (getAssignmentSectionCode(target) || '').trim().toUpperCase();
    if (!courseKey || !sectionKey) return [];

    return assignments
      .filter((other) => {
        if (other.id === target.id) return false;
        const otherCourseKey = other.courseId || other.course?.code;
        const otherSectionKey = (getAssignmentSectionCode(other) || '').trim().toUpperCase();
        return (
          otherCourseKey === courseKey &&
          otherSectionKey === sectionKey &&
          other.semester === target.semester &&
          other.academicYear === target.academicYear
        );
      })
      .sort((a, b) => {
        const dayDiff = (a.timeSlot?.dayOfWeek ?? 0) - (b.timeSlot?.dayOfWeek ?? 0);
        if (dayDiff !== 0) return dayDiff;
        return (a.timeSlot?.startTime || '').localeCompare(b.timeSlot?.startTime || '');
      });
  };

  const renderConnectedBadge = (assignment: Assignment, compact = false) => {
    const siblings = getConnectedSlots(assignment);
    if (siblings.length === 0) return null;

    const label =
      siblings.length === 1
        ? `Also: ${compact ? shortDayNames[siblings[0].timeSlot?.dayOfWeek ?? 0] : dayNames[siblings[0].timeSlot?.dayOfWeek ?? 0]} (${formatTime(siblings[0].timeSlot?.startTime)}–${formatTime(siblings[0].timeSlot?.endTime)})`
        : `Also: ${siblings.map((s) => shortDayNames[s.timeSlot?.dayOfWeek ?? 0]).join(', ')}`;

    return (
      <Tooltip
        title={
          <Box>
            <Typography variant="caption" fontWeight="bold" display="block">
              Connected sessions for {assignment.course?.code} ({getAssignmentSectionCode(assignment)}):
            </Typography>
            {siblings.map((s) => (
              <Typography key={s.id} variant="caption" display="block">
                • {dayNames[s.timeSlot?.dayOfWeek ?? 0]} {formatTime(s.timeSlot?.startTime)} – {formatTime(s.timeSlot?.endTime)}
                {s.room ? ` (${s.room})` : ''}
                {s.faculty ? ` — ${s.faculty.firstName} ${s.faculty.lastName}` : ''}
              </Typography>
            ))}
          </Box>
        }
        arrow
      >
        <Chip
          icon={<LinkIcon sx={{ fontSize: 14 }} />}
          label={label}
          size="small"
          color="info"
          variant="outlined"
          sx={{ mt: 0.75, maxWidth: '100%' }}
        />
      </Tooltip>
    );
  };
  const academicYearOptions = ['2024-2025', '2025-2026', '2026-2027', '2027-2028'];
  const loadTypes = [
    { value: 'Regular', label: 'Regular Load' },
    { value: 'Extra', label: 'Extra Load' },
    { value: 'Temporary', label: 'Temporary Substitution' },
    { value: 'OJT', label: 'OJT Supervision' },
    { value: 'Seminar', label: 'Seminar/Workshop' },
  ];

  const timeSlots = Array.from({ length: (21 * 60 - (7 * 60 + 30)) / 30 + 1 }, (_, i) => {
    const totalMinutes = 7 * 60 + 30 + i * 30;
    const hours24 = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    const value = `${String(hours24).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    const period = hours24 >= 12 ? 'PM' : 'AM';
    const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
    const label = `${hours12}:${String(minutes).padStart(2, '0')} ${period}`;
    return { value, label };
  });

  const availableTimeSlots = [...timeSlots];
  for (const slot of [{ startTime: watchedStartTime, endTime: watchedEndTime }, ...additionalTimeSlots]) {
    for (const extraTime of [slot.startTime, slot.endTime]) {
      if (extraTime && !availableTimeSlots.some((s) => s.value === extraTime)) {
        availableTimeSlots.push({ value: extraTime, label: extraTime });
      }
    }
  }
  availableTimeSlots.sort((a, b) => a.value.localeCompare(b.value));

  const getAllConfiguredSlots = () => [
    { dayOfWeek: watchedDayOfWeek, startTime: watchedStartTime, endTime: watchedEndTime },
    ...additionalTimeSlots,
  ];

  const hasOverlappingConfiguredSlots = (slots: Array<{ dayOfWeek: number; startTime: string; endTime: string }>) => {
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        if (slots[i].dayOfWeek === slots[j].dayOfWeek) {
          if (slots[i].startTime < slots[j].endTime && slots[i].endTime > slots[j].startTime) {
            return true;
          }
        }
      }
    }
    return false;
  };

  const getRoomConflict = (
    roomCode: string,
    slots: Array<{ dayOfWeek: number; startTime: string; endTime: string }>,
    semester: string,
    academicYear: string,
    excludeAssignmentId?: string,
    excludeSectionId?: string
  ): string | null => {
    const normalizedRoom = (roomCode || '').trim().toLowerCase();
    if (!normalizedRoom || ['tba', 'tbd', 'field'].includes(normalizedRoom)) {
      return null;
    }

    const overlaps = (
      a: { dayOfWeek: number; startTime: string; endTime: string },
      b: { dayOfWeek: number; startTime: string; endTime: string }
    ) => a.dayOfWeek === b.dayOfWeek && a.startTime < b.endTime && a.endTime > b.startTime;

    for (const slot of slots) {
      if (!slot.startTime || !slot.endTime || getDurationHours(slot.startTime, slot.endTime) <= 0) {
        continue;
      }

      const assignmentConflict = roomAssignments.find(
        (a) =>
          a.id !== excludeAssignmentId &&
          a.status !== 'Completed' &&
          a.semester === semester &&
          a.academicYear === academicYear &&
          (a.room || '').trim().toLowerCase() === normalizedRoom &&
          a.timeSlot &&
          overlaps(a.timeSlot, slot)
      );
      if (assignmentConflict) {
        const sec = getAssignmentSectionCode(assignmentConflict);
        return `${assignmentConflict.course?.code || 'Class'}${sec ? ` (${sec})` : ''} • ${dayNames[slot.dayOfWeek]} ${formatTime(assignmentConflict.timeSlot.startTime)}–${formatTime(assignmentConflict.timeSlot.endTime)}`;
      }

      const termAssignments = roomAssignments.filter(
        (a) => a.status !== 'Completed' && a.semester === semester && a.academicYear === academicYear
      );
      const assignedSectionIds = new Set(termAssignments.map((a) => a.sectionId).filter(Boolean));
      const assignedSectionKeys = new Set(
        termAssignments.map((a) => `${a.courseId}::${getAssignmentSectionCode(a).trim().toUpperCase()}`)
      );

      const sectionConflict = roomSections.find(
        (s) =>
          s.id !== excludeSectionId &&
          !assignedSectionIds.has(s.id) &&
          !assignedSectionKeys.has(`${s.course?.id || ''}::${(s.sectionCode || '').trim().toUpperCase()}`) &&
          s.status !== 'Completed' &&
          s.status !== 'Cancelled' &&
          s.semester === semester &&
          s.academicYear === academicYear &&
          (s.room || '').trim().toLowerCase() === normalizedRoom &&
          Array.isArray(s.timeSlots) &&
          s.timeSlots.some((secSlot: any) => overlaps(secSlot, slot))
      );
      if (sectionConflict) {
        return `${sectionConflict.course?.code || 'Section'} (${sectionConflict.sectionCode}) • ${dayNames[slot.dayOfWeek]}`;
      }
    }

    return null;
  };

  useEffect(() => {
    fetchData();
  }, [filters]);

  useEffect(() => {
    if (watchedFacultyId) {
      const faculty = facultyList.find(f => f.id === watchedFacultyId);
      setSelectedFaculty(faculty || null);
    }
  }, [watchedFacultyId]);

  useEffect(() => {
    if (watchedCourseId) {
      const course = courses.find(c => c.id === watchedCourseId);
      setSelectedCourse(course || null);
    }
  }, [watchedCourseId]);

  useEffect(() => {
    if (
      activeStep === 2 &&
      (isServicingSubject || watchedFacultyId) &&
      watchedCourseId &&
      watchedType &&
      watchedDayOfWeek !== undefined &&
      watchedStartTime &&
      watchedEndTime
    ) {
      validateCurrentAssignment();
    }
  }, [activeStep, isServicingSubject, watchedFacultyId, watchedCourseId, watchedType, watchedDayOfWeek, watchedStartTime, watchedEndTime, watchedRoom, watchedSemester, watchedAcademicYear, additionalTimeSlots]);

  useEffect(() => {
    if (!dialogOpen || !watchedCourseId) {
      setReferenceNotice('');
      return;
    }

    if (skipReferenceFillRef.current) {
      skipReferenceFillRef.current = false;
      return;
    }

    const targetSemester = watchedSemester || filters.semester;
    const targetAcademicYear = watchedAcademicYear || filters.academicYear;
    const previousAcademicYear = getPreviousAcademicYear(targetAcademicYear);
    if (!previousAcademicYear) {
      setReferenceNotice('');
      return;
    }

    let cancelled = false;
    const applyDefaultFromPrevious = async () => {
      let pool = referenceAssignments;
      if (targetSemester !== filters.semester || targetAcademicYear !== filters.academicYear) {
        try {
          pool = await getAssignments({ semester: targetSemester, academicYear: previousAcademicYear });
        } catch {
          pool = [];
        }
      }

      if (cancelled) return;

      const match =
        pool.find((a) => a.courseId === watchedCourseId && a.facultyId === watchedFacultyId && a.timeSlot) ||
        pool.find((a) => a.courseId === watchedCourseId && a.timeSlot);

      if (match?.timeSlot) {
        setValue('dayOfWeek', match.timeSlot.dayOfWeek);
        setValue('startTime', match.timeSlot.startTime);
        setValue('endTime', match.timeSlot.endTime);
        if (match.room) setValue('room', match.room);
        if (match.section) setValue('section', match.section);
        setReferenceNotice(
          `Default time slot pre-filled from ${targetSemester} Semester ${previousAcademicYear} (${dayNames[match.timeSlot.dayOfWeek]} ${match.timeSlot.startTime}–${match.timeSlot.endTime}).`
        );
      } else {
        const courseObj = courses.find((c) => c.id === watchedCourseId);
        const requiredHours = getCourseRequiredHours(courseObj);
        if (requiredHours > 0) {
          const baseStart = watchedStartTime || '09:00';
          const suggestedEnd = addHoursToTime(baseStart, requiredHours);
          setValue('endTime', suggestedEnd);
          setReferenceNotice(
            `Default end time suggested from ${courseObj?.code} required hours (${requiredHours}h: Lec ${Number(courseObj?.lectureHours || 0)}h, Lab ${Number(courseObj?.laboratoryHours || 0)}h).`
          );
        } else {
          setReferenceNotice('');
        }
      }
    };

    applyDefaultFromPrevious();
    return () => {
      cancelled = true;
    };
  }, [dialogOpen, watchedCourseId, watchedFacultyId, watchedSemester, watchedAcademicYear, referenceAssignments]);

  const facultyTermHoursMap = new Map<string, number>();
  for (const a of assignments) {
    if (!a.facultyId || (a.status !== 'Approved' && a.status !== 'Active')) continue;
    const hours = getDurationHours(a.timeSlot?.startTime, a.timeSlot?.endTime) || Number(a.contactHours || 0);
    facultyTermHoursMap.set(a.facultyId, (facultyTermHoursMap.get(a.facultyId) || 0) + hours);
  }

  const facultyList = faculty.map((f) => {
    const termHours = facultyTermHoursMap.get(f.id) || 0;
    return {
      ...f,
      termHours,
      label: `${f.firstName} ${f.lastName} (${f.employeeId}) — ${f.department} — ${termHours}h`,
      value: f.id,
    };
  });

  const courseList = courses.map(c => ({
    ...c,
    label: `${c.code} - ${c.name}`,
    value: c.id
  }));

  const getAssignmentSectionCode = (assignment: Assignment) =>
    (assignment.section || assignment.sectionEntity?.sectionCode || '').trim();

  const getCanonicalProgramKey = (program?: string | null) => {
    if (!program) return '';
    const p = program.toLowerCase().trim();
    if (p === 'dcpet' || p.includes('computer engineering')) return 'DCPET';
    if (p === 'decet' || p.includes('electronics engineering') || p.includes('electronics communication')) return 'DECET';
    if (p === 'dmet' || p.includes('mechanical engineering')) return 'DMET';
    if (p === 'deet' || p.includes('electrical engineering')) return 'DEET';
    if (p === 'domt' || p.includes('office management')) return 'DOMT';
    if (p === 'dit' || p.includes('information technology')) return 'DIT';
    return program;
  };

  const getProgramLabel = (programKey: string) => {
    switch (programKey) {
      case 'DCPET':
        return 'DCPET - Computer Eng. Tech.';
      case 'DECET':
        return 'DECET - Electronics Eng. Tech.';
      case 'DMET':
        return 'DMET - Mechanical Eng. Tech.';
      case 'DEET':
        return 'DEET - Electrical Eng. Tech.';
      case 'DOMT':
        return 'DOMT - Office Mgmt. Tech.';
      case 'DIT':
        return 'DIT - Information Tech.';
      default:
        return programKey;
    }
  };

  const availableProgramFilters = Array.from(
    new Set([
      ...assignments.map((a) => getCanonicalProgramKey(a.course?.program)).filter(Boolean),
      ...courses.map((c) => getCanonicalProgramKey(c.program)).filter(Boolean),
    ])
  ).sort();

  const availableCourseFilters = Array.from(
    new Map(
      [
        ...assignments
          .filter((a) => programFilter === 'All' || getCanonicalProgramKey(a.course?.program) === programFilter)
          .map((a) => a.course)
          .filter((c): c is Course => Boolean(c?.code)),
        ...courses.filter((c) => programFilter === 'All' || getCanonicalProgramKey(c.program) === programFilter),
      ].map((c) => [c.code, { code: c.code, name: c.name }])
    ).values()
  ).sort((a, b) => a.code.localeCompare(b.code));

  const availableSectionFilters = Array.from(
    new Set(
      assignments
        .filter((a) => programFilter === 'All' || getCanonicalProgramKey(a.course?.program) === programFilter)
        .filter((a) => courseFilter === 'All' || a.course?.code === courseFilter)
        .map(getAssignmentSectionCode)
        .filter((code) => {
          if (!code) return false;
          if (yearLevelFilter === 'All') return true;
          return code.includes(` ${yearLevelFilter}-`) || code.startsWith(`${yearLevelFilter}-`);
        })
    )
  ).sort();

  const filteredAssignments = assignments.filter((assignment) => {
    if (programFilter !== 'All' && getCanonicalProgramKey(assignment.course?.program) !== programFilter) {
      return false;
    }
    if (courseFilter !== 'All' && assignment.course?.code !== courseFilter) {
      return false;
    }
    const code = getAssignmentSectionCode(assignment);
    if (yearLevelFilter !== 'All') {
      if (!code.includes(` ${yearLevelFilter}-`) && !code.startsWith(`${yearLevelFilter}-`)) {
        return false;
      }
    }
    if (sectionFilter !== 'All' && code.toLowerCase() !== sectionFilter.toLowerCase()) {
      return false;
    }
    return true;
  });

  const sectionOptions = Array.from(
    new Set([
      ...sections
        .filter((s) => !watchedCourseId || s.course?.id === watchedCourseId)
        .map((s) => s.sectionCode),
      ...sections.map((s) => s.sectionCode),
      ...assignments.map((a) => a.section || a.sectionEntity?.sectionCode).filter(Boolean) as string[],
      ...referenceAssignments.map((a) => a.section || a.sectionEntity?.sectionCode).filter(Boolean) as string[],
    ])
  ).sort();

  const fetchData = async () => {
    try {
      setLoading(true);
      const previousAcademicYear = getPreviousAcademicYear(filters.academicYear);
      const [assignmentsData, allRoomAssignmentsData, facultyData, coursesData, previousAssignmentsData, sectionsData, allRoomSectionsData, roomsData, missingData] = await Promise.all([
        getAssignments(filters),
        getAssignments({ ...filters, includeAllRooms: true }).catch(() => null),
        getFaculty({ includeAll: true }),
        getCourses({ academicYear: filters.academicYear }),
        previousAcademicYear
          ? getAssignments({ semester: filters.semester, academicYear: previousAcademicYear }).catch(() => [])
          : Promise.resolve([]),
        sectionService.getAllSections().catch(() => []),
        sectionService.getAllSections({ includeAllRooms: true }).catch(() => null),
        getRooms().catch(() => []),
        getMissingCurriculumSubjects({
          semester: filters.semester,
          academicYear: filters.academicYear,
        }).catch(() => null),
      ]);
      setAssignments(assignmentsData);
      setRoomAssignments(allRoomAssignmentsData || assignmentsData);
      setFaculty(facultyData);
      setCourses(coursesData);
      setReferenceAssignments(previousAssignmentsData);
      setSections(sectionsData);
      setRoomSections(allRoomSectionsData || sectionsData);
      setRooms(roomsData);
      setMissingCurriculumSections(missingData?.sections || []);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const validateCurrentAssignment = async () => {
    try {
      const slots = getAllConfiguredSlots();
      const results = await Promise.all(
        slots.map((slot) =>
          validateAssignment({
            facultyId: isServicingSubject ? undefined : watchedFacultyId,
            courseId: watchedCourseId,
            type: watchedType,
            timeSlot: slot,
            room: watchedRoom,
            semester: watchedSemester || filters.semester,
            academicYear: watchedAcademicYear || filters.academicYear,
          })
        )
      );

      const allErrors = results.flatMap((r, idx) =>
        (r.errors || []).map((errMsg: string) =>
          slots.length > 1 ? `${dayNames[slots[idx].dayOfWeek]} (${slots[idx].startTime}-${slots[idx].endTime}): ${errMsg}` : errMsg
        )
      );

      setValidationResult({
        valid: results.every((r) => r.valid),
        errors: Array.from(new Set(allErrors)),
      });
    } catch (err: any) {
      setValidationResult({
        valid: false,
        errors: [err.response?.data?.error || 'Validation failed']
      });
    }
  };

  const handleOpenDialog = () => {
    reset({
      facultyId: '',
      courseId: '',
      type: 'Regular',
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '12:00',
      semester: filters.semester,
      academicYear: filters.academicYear,
      section: '',
      room: 'TBA',
      notes: '',
    });
    setAdditionalTimeSlots([]);
    setIsServicingSubject(false);
    setDialogError('');
    setActiveStep(0);
    setValidationResult(null);
    setSelectedFaculty(null);
    setSelectedCourse(null);
    setDialogOpen(true);
  };

  const handleAssignMissingSubject = (sectionCode: string, item: any) => {
    const matchedCourse =
      courses.find((c) => c.id === item.courseId) ||
      courses.find(
        (c) =>
          c.code.trim().toUpperCase() === String(item.code || '').trim().toUpperCase() &&
          (!c.semester || c.semester === filters.semester)
      ) ||
      null;

    reset({
      facultyId: '',
      courseId: matchedCourse?.id || item.courseId || '',
      type: 'Regular',
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '12:00',
      semester: filters.semester,
      academicYear: filters.academicYear,
      section: sectionCode,
      room: 'TBA',
      notes: '',
    });
    setAdditionalTimeSlots([]);
    setIsServicingSubject(false);
    setDialogError('');
    setActiveStep(0);
    setValidationResult(null);
    setSelectedFaculty(null);
    setSelectedCourse(matchedCourse);
    setDialogOpen(true);
  };

  const handleCopyAssignment = (assignment: Assignment) => {
    const isServicing =
      !assignment.facultyId && Boolean(assignment.notes?.toLowerCase().includes('servicing'));
    skipReferenceFillRef.current = true;
    reset({
      facultyId: assignment.facultyId || '',
      courseId: assignment.courseId,
      type: assignment.type,
      dayOfWeek: assignment.timeSlot?.dayOfWeek ?? 1,
      startTime: assignment.timeSlot?.startTime || '09:00',
      endTime: assignment.timeSlot?.endTime || '12:00',
      semester: assignment.semester || filters.semester,
      academicYear: assignment.academicYear || filters.academicYear,
      section: '',
      room: assignment.room || '',
      notes: assignment.notes || '',
    });
    setAdditionalTimeSlots([]);
    setIsServicingSubject(isServicing);
    setDialogError('');
    setActiveStep(0);
    setValidationResult(null);
    setSelectedFaculty(facultyList.find((f) => f.id === assignment.facultyId) || null);
    setSelectedCourse(courses.find((c) => c.id === assignment.courseId) || assignment.course || null);
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setActiveStep(0);
    setValidationResult(null);
    setSelectedFaculty(null);
    setSelectedCourse(null);
    setAdditionalTimeSlots([]);
    reset();
  };

  const handleNext = () => {
    setActiveStep((prevActiveStep) => prevActiveStep + 1);
  };

  const handleBack = () => {
    setActiveStep((prevActiveStep) => prevActiveStep - 1);
  };

  const onInvalidCreate = (formErrors: any) => {
    const firstErr = Object.values(formErrors)[0] as any;
    setDialogError(firstErr?.message || 'Please complete all required fields before submitting.');
  };

  const onSubmit = async (data: AssignmentFormData) => {
    try {
      setSubmittingCreate(true);
      setDialogError('');
      const slots = [
        { dayOfWeek: data.dayOfWeek, startTime: data.startTime, endTime: data.endTime },
        ...additionalTimeSlots,
      ];

      const isSubstitution = data.type === 'Temporary';
      const backendType = isSubstitution ? 'Regular' : data.type;

      for (const slot of slots) {
        await createAssignment({
          ...data,
          type: backendType,
          isSubstitution,
          facultyId: isServicingSubject || !data.facultyId ? null : data.facultyId,
          notes:
            data.notes ||
            (isServicingSubject ? 'Servicing Subject (Other College)' : ''),
          section: (data.section || '').trim(),
          dayOfWeek: slot.dayOfWeek,
          startTime: slot.startTime,
          endTime: slot.endTime,
          timeSlot: slot,
          creditHours: selectedCourse?.credits || 0,
          contactHours:
            slots.length > 1
              ? getDurationHours(slot.startTime, slot.endTime)
              : selectedCourse?.contactHours || getDurationHours(slot.startTime, slot.endTime),
        });
      }

      // Ensure the newly created assignment is visible under the active filters
      const termChanged = data.semester !== filters.semester || data.academicYear !== filters.academicYear;
      if (programFilter !== 'All' && getCanonicalProgramKey(selectedCourse?.program) !== programFilter) {
        setProgramFilter('All');
      }
      if (courseFilter !== 'All' && selectedCourse?.code !== courseFilter) setCourseFilter('All');
      if (sectionFilter !== 'All' && (data.section || '') !== sectionFilter) setSectionFilter('All');
      if (yearLevelFilter !== 'All' && !(data.section || '').includes(` ${yearLevelFilter}-`)) {
        setYearLevelFilter('All');
      }

      if (termChanged) {
        setFilters({ semester: data.semester, academicYear: data.academicYear });
      } else {
        await fetchData();
      }
      handleCloseDialog();
      setError('');
      setSuccessMessage(`Created ${slots.length} assignment(s) for ${selectedCourse?.code || 'subject'}.`);
    } catch (err: any) {
      const msg = err.response?.data?.error || 'Failed to create assignment';
      setDialogError(msg);
      setError(msg);
    } finally {
      setSubmittingCreate(false);
    }
  };

  const handleApprove = async (assignmentId: string) => {
    const target = assignments.find((a) => a.id === assignmentId);
    const assignmentLabel = target
      ? `${target.course?.code || 'Class'}${getAssignmentSectionCode(target) ? ` (${getAssignmentSectionCode(target)})` : ''}${target.faculty ? ` — ${target.faculty.firstName} ${target.faculty.lastName}` : ''}`
      : undefined;

    try {
      await approveAssignment(assignmentId);
      await fetchData();
      setError('');
      setSuccessMessage('Assignment approved.');
      toast.success('Assignment approved.');
    } catch (err: any) {
      const msg = err.response?.data?.error || 'Failed to approve assignment';
      setSuccessMessage('');
      setError(msg);
      setApproveErrorDialog({
        title: 'Cannot Approve Assignment',
        message: msg,
        assignmentLabel,
      });
    }
  };

  const handleGenerateProposed = async () => {
    try {
      setGeneratingProposed(true);
      setError('');
      setSuccessMessage('');
      const result = await generateProposedAssignments({
        semester: filters.semester,
        academicYear: filters.academicYear,
        program: programFilter !== 'All' ? programFilter : undefined,
      });
      await fetchData();
      const refText = result.previousAcademicYear
        ? ` (scheduled using ${filters.semester} Semester ${result.previousAcademicYear} reference where available)`
        : '';
      setSuccessMessage(
        `Generated ${result.createdCount} proposed assignment(s) for ${filters.semester} Semester ${filters.academicYear}${refText}. Skipped ${result.skippedCount} existing.`
      );
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to generate proposed assignments');
    } finally {
      setGeneratingProposed(false);
    }
  };

  const handleEditClick = (assignment: Assignment) => {
    setEditingAssignment(assignment);
    reset({
      facultyId: assignment.facultyId || '',
      courseId: assignment.courseId,
      type: assignment.isSubstitution ? 'Temporary' : assignment.type,
      dayOfWeek: assignment.timeSlot.dayOfWeek,
      startTime: assignment.timeSlot.startTime,
      endTime: assignment.timeSlot.endTime,
      semester: assignment.semester,
      academicYear: assignment.academicYear,
      section: assignment.section || assignment.sectionEntity?.sectionCode || '',
      room: assignment.room || assignment.sectionEntity?.room || '',
      lectureHours: assignment.lectureHours || 0,
      laboratoryHours: assignment.laboratoryHours || 0,
      notes: assignment.notes || '',
    });
    setEditAdditionalTimeSlots([]);
    setEditDialogOpen(true);
  };

  const handleEditClose = () => {
    setEditDialogOpen(false);
    setEditingAssignment(null);
    setEditAdditionalTimeSlots([]);
  };

  const handleEditSubmit = async (data: AssignmentFormData) => {
    if (!editingAssignment) return;
    
    try {
      const primaryDuration = getDurationHours(data.startTime, data.endTime);
      const isSubstitution = data.type === 'Temporary';
      const backendType = isSubstitution ? 'Regular' : data.type;
      const assignmentData: Record<string, any> = {
        facultyId: data.facultyId,
        courseId: data.courseId,
        type: backendType,
        isSubstitution,
        semester: data.semester,
        academicYear: data.academicYear,
        section: data.section || '',
        room: data.room || '',
        lectureHours: Number(data.lectureHours || 0),
        laboratoryHours: Number(data.laboratoryHours || 0),
        notes: data.notes || '',
        timeSlot: {
          dayOfWeek: Number(data.dayOfWeek),
          startTime: data.startTime,
          endTime: data.endTime,
        },
      };

      if (editAdditionalTimeSlots.length > 0 && primaryDuration > 0) {
        assignmentData.contactHours = primaryDuration;
      }
      
      await updateAssignment(editingAssignment.id, assignmentData);

      if (editAdditionalTimeSlots.length > 0) {
        const courseObj = courses.find((c) => c.id === data.courseId) || editingAssignment.course;
        await Promise.all(
          editAdditionalTimeSlots.map((slot) =>
            createAssignment({
              facultyId: data.facultyId,
              courseId: data.courseId,
              type: backendType,
              isSubstitution,
              semester: data.semester,
              academicYear: data.academicYear,
              section: data.section || '',
              room: data.room || '',
              notes: data.notes || '',
              dayOfWeek: slot.dayOfWeek,
              startTime: slot.startTime,
              endTime: slot.endTime,
              timeSlot: slot,
              creditHours: Number(courseObj?.credits || editingAssignment.creditHours || 0),
              contactHours: Math.max(0.5, getDurationHours(slot.startTime, slot.endTime)),
              lectureHours: 0,
              laboratoryHours: Math.max(0.5, getDurationHours(slot.startTime, slot.endTime)),
            })
          )
        );
      }

      await fetchData();
      handleEditClose();
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to update assignment');
    }
  };

  const handleDeleteAssignment = (assignmentId: string, closeEditDialog = false) => {
    setDeleteTarget({ id: assignmentId, closeEditDialog });
  };

  const confirmDeleteAssignment = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await deleteAssignment(deleteTarget.id);
      await fetchData();
      if (deleteTarget.closeEditDialog) {
        handleEditClose();
      }
      setError('');
      setSuccessMessage('Assignment deleted.');
      toast.success('Assignment deleted.');
      setDeleteTarget(null);
    } catch (err: any) {
      const msg = err.response?.data?.error || 'Failed to delete assignment';
      setError(msg);
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  const getStatusColor = (status: string) => {
    const colors = {
      Proposed: 'warning',
      Approved: 'info',
      Active: 'success',
      Completed: 'default',
    };
    return colors[status as keyof typeof colors] || 'default';
  };

  const getTypeColor = (type: string) => {
    const colors = {
      Regular: 'primary',
      Extra: 'warning',
      Temporary: 'secondary',
      OJT: 'info',
      Seminar: 'default',
    };
    return colors[type as keyof typeof colors] || 'default';
  };

  const formatTime = (time?: string) => {
    if (!time || !time.includes(':')) return '—';
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const getLoadLimitForType = (type: string) => {
    const limits = {
      Regular: { regular: 21, extra: 9 },
      PartTime: { regular: 12, extra: 0 },
      Temporary: { regular: 21, extra: 9 },
      Designee: { regular: 9, extra: 6 },
      AdminFaculty: { regular: 0, extra: 15 }, // All load is extra (part-time hours)
      FullTimePartTime: { regular: 24, extra: 0 },
    };
    return limits[type as keyof typeof limits] || { regular: 0, extra: 0 };
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3} flexWrap="wrap" gap={2}>
        <Typography variant="h4" gutterBottom>
          Assignment Management
        </Typography>
        <Box display="flex" gap={1.5}>
          <Button
            variant="outlined"
            startIcon={generatingProposed ? <CircularProgress size={16} /> : <ScheduleIcon />}
            onClick={handleGenerateProposed}
            disabled={generatingProposed}
          >
            {generatingProposed ? 'Generating...' : 'Generate Proposed Subjects'}
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleOpenDialog}
          >
            Create Assignment
          </Button>
        </Box>
      </Box>

      {successMessage && (
        <Alert severity="success" sx={{ mb: 3 }} onClose={() => setSuccessMessage('')}>
          {successMessage}
        </Alert>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Filters */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <InputLabel>Semester</InputLabel>
              <Select
                value={filters.semester}
                label="Semester"
                onChange={(e) => setFilters({ ...filters, semester: e.target.value })}
              >
                <MenuItem value="First">First Semester</MenuItem>
                <MenuItem value="Second">Second Semester</MenuItem>
                <MenuItem value="Summer">Summer</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: 150 }}>
              <InputLabel>Academic Year</InputLabel>
              <Select
                value={filters.academicYear}
                label="Academic Year"
                onChange={(e) => setFilters({ ...filters, academicYear: e.target.value })}
              >
                {academicYearOptions.map((year) => (
                  <MenuItem key={year} value={year}>{year}</MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: 200 }}>
              <InputLabel>Program</InputLabel>
              <Select
                value={programFilter}
                label="Program"
                onChange={(e) => {
                  setProgramFilter(e.target.value);
                  setCourseFilter('All');
                  setSectionFilter('All');
                }}
              >
                <MenuItem value="All">All Programs</MenuItem>
                {availableProgramFilters.map((program) => (
                  <MenuItem key={program} value={program}>
                    {getProgramLabel(program)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: 220 }}>
              <InputLabel>Subject</InputLabel>
              <Select
                value={courseFilter}
                label="Subject"
                onChange={(e) => {
                  setCourseFilter(e.target.value);
                  setSectionFilter('All');
                }}
              >
                <MenuItem value="All">All Subjects</MenuItem>
                {availableCourseFilters.map((c) => (
                  <MenuItem key={c.code} value={c.code}>
                    {c.code} - {c.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel>Year Level</InputLabel>
              <Select
                value={yearLevelFilter}
                label="Year Level"
                onChange={(e) => {
                  setYearLevelFilter(e.target.value);
                  setSectionFilter('All');
                }}
              >
                <MenuItem value="All">All Years</MenuItem>
                <MenuItem value="1">1st Year</MenuItem>
                <MenuItem value="2">2nd Year</MenuItem>
                <MenuItem value="3">3rd Year</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel>Section</InputLabel>
              <Select
                value={sectionFilter}
                label="Section"
                onChange={(e) => setSectionFilter(e.target.value)}
              >
                <MenuItem value="All">All Sections</MenuItem>
                {availableSectionFilters.map((sec) => (
                  <MenuItem key={sec} value={sec}>{sec}</MenuItem>
                ))}
              </Select>
            </FormControl>

            <Box sx={{ ml: 'auto' }}>
              <Tabs
                value={viewMode}
                onChange={(_, newMode) => setViewMode(newMode)}
                sx={{ minHeight: 36 }}
              >
                <Tab value="table" label="Table View" sx={{ minHeight: 36, py: 0.5 }} />
                <Tab value="week" label="Weekly Summary" sx={{ minHeight: 36, py: 0.5 }} />
              </Tabs>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Curriculum-Based Missing Subject Suggestions per Section */}
      {(() => {
        const filteredMissingSections = missingCurriculumSections.filter((sec) => {
          if (programFilter !== 'All' && sec.programKey !== programFilter && sec.program !== programFilter) {
            return false;
          }
          if (yearLevelFilter !== 'All' && String(sec.yearLevel) !== yearLevelFilter) {
            return false;
          }
          if (sectionFilter !== 'All' && sec.sectionCode !== sectionFilter) {
            return false;
          }
          return true;
        });

        if (filteredMissingSections.length === 0) return null;

        const totalMissingCount = filteredMissingSections.reduce(
          (sum, sec) => sum + (sec.missingCount || 0),
          0
        );

        return (
          <Card sx={{ mb: 3, borderLeft: 4, borderLeftColor: 'warning.main' }}>
            <CardContent sx={{ py: 2, '&:last-child': { pb: 2 } }}>
              <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                <Box display="flex" alignItems="center" gap={1}>
                  <WarningIcon color="warning" fontSize="small" />
                  <Typography variant="subtitle1" fontWeight={700}>
                    Missing Curriculum Subjects ({totalMissingCount} across {filteredMissingSections.length} section{filteredMissingSections.length > 1 ? 's' : ''})
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    • {filters.semester} Semester {filters.academicYear} — click a subject to assign &amp; tag schedule
                  </Typography>
                </Box>
                <Button size="small" onClick={() => setShowMissingSubjects((prev) => !prev)}>
                  {showMissingSubjects ? 'Hide' : 'Show'}
                </Button>
              </Box>

              {showMissingSubjects && (
                <Box sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                  {filteredMissingSections.map((sec) => (
                    <Box
                      key={sec.sectionCode}
                      sx={{
                        p: 1.25,
                        borderRadius: 1,
                        bgcolor: 'action.hover',
                      }}
                    >
                      <Box display="flex" alignItems="center" gap={1} mb={0.75} flexWrap="wrap">
                        <Typography variant="body2" fontWeight={700}>
                          {sec.sectionCode}
                        </Typography>
                        <Chip
                          size="small"
                          label={`${sec.missingCount} / ${sec.totalExpected} remaining`}
                          color="warning"
                          variant="outlined"
                        />
                      </Box>
                      <Box display="flex" flexWrap="wrap" gap={0.75}>
                        {(sec.missingSubjects || []).map((item: any) => (
                          <Chip
                            key={`${sec.sectionCode}::${item.code}`}
                            size="small"
                            clickable
                            icon={<AddIcon />}
                            color={item.status === 'Partial' ? 'warning' : 'error'}
                            variant="outlined"
                            label={
                              item.status === 'Partial'
                                ? `${item.code} — ${item.name} (${item.assignedHours}/${item.requiredHours}h, ${item.remainingHours}h left)`
                                : `${item.code} — ${item.name} (${item.requiredHours}h)`
                            }
                            onClick={() => handleAssignMissingSubject(sec.sectionCode, item)}
                          />
                        ))}
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>
        );
      })()}

      {/* Assignment Statistics Cards */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center">
                <ScheduleIcon color="primary" sx={{ mr: 2 }} />
                <Box>
                  <Typography variant="h6">{filteredAssignments.length}</Typography>
                  <Typography variant="body2" color="textSecondary">
                    Total Assignments
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center">
                <CheckIcon color="success" sx={{ mr: 2 }} />
                <Box>
                  <Typography variant="h6">
                    {filteredAssignments.filter(a => a.status === 'Active' || a.status === 'Approved').length}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Active / Approved
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center">
                <WarningIcon color="warning" sx={{ mr: 2 }} />
                <Box>
                  <Typography variant="h6">
                    {filteredAssignments.filter(a => a.status === 'Proposed').length}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Pending Approval
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center">
                <TimeIcon color="info" sx={{ mr: 2 }} />
                <Box>
                  <Typography variant="h6">
                    {filteredAssignments.filter(a => !a.faculty).length}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Unassigned Faculty
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {viewMode === 'week' ? (() => {
        const GRID_START_HOUR = 7;
        const GRID_END_HOUR = 21;
        const HOUR_WIDTH = 86;
        const LANE_HEIGHT = 114;
        const hoursAxis = Array.from(
          { length: GRID_END_HOUR - GRID_START_HOUR },
          (_, i) => GRID_START_HOUR + i
        );
        const toMins = (t?: string) => {
          if (!t || !t.includes(':')) return GRID_START_HOUR * 60;
          const [h, m] = t.split(':').map(Number);
          return (h || 0) * 60 + (m || 0);
        };
        const formatHourLabel = (h: number) => {
          const period = h >= 12 ? 'PM' : 'AM';
          const h12 = h % 12 === 0 ? 12 : h % 12;
          return `${h12}:00 ${period}`;
        };

        return (
          <Paper variant="outlined" sx={{ overflowX: 'auto', borderRadius: 3 }}>
            <Box sx={{ minWidth: 110 + hoursAxis.length * HOUR_WIDTH }}>
              {/* Time Header Row */}
              <Box
                sx={{
                  display: 'flex',
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                  bgcolor: '#F8FAFC',
                  position: 'sticky',
                  top: 0,
                  zIndex: 3,
                }}
              >
                <Box
                  sx={{
                    width: 110,
                    flexShrink: 0,
                    p: 1.5,
                    borderRight: '1px solid',
                    borderColor: 'divider',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Typography variant="subtitle2" fontWeight={700} color="text.secondary">
                    Day / Time
                  </Typography>
                </Box>
                {hoursAxis.map((h) => (
                  <Box
                    key={h}
                    sx={{
                      width: HOUR_WIDTH,
                      flexShrink: 0,
                      p: 1.25,
                      borderRight: '1px solid',
                      borderColor: 'divider',
                      textAlign: 'center',
                      '&:last-child': { borderRight: 'none' },
                    }}
                  >
                    <Typography variant="caption" fontWeight={600} color="text.secondary">
                      {formatHourLabel(h)}
                    </Typography>
                  </Box>
                ))}
              </Box>

              {/* Day Rows (Monday - Saturday) */}
              {[1, 2, 3, 4, 5, 6].map((dayIndex) => {
                const dayAssignments = filteredAssignments
                  .filter((a) => a.timeSlot?.dayOfWeek === dayIndex)
                  .sort((a, b) => toMins(a.timeSlot?.startTime) - toMins(b.timeSlot?.startTime));

                // Pack overlapping classes into non-overlapping horizontal lanes
                const lanes: Assignment[][] = [];
                dayAssignments.forEach((a) => {
                  const startM = toMins(a.timeSlot?.startTime);
                  const placed = lanes.find((lane) => {
                    const last = lane[lane.length - 1];
                    return toMins(last.timeSlot?.endTime) <= startM;
                  });
                  if (placed) {
                    placed.push(a);
                  } else {
                    lanes.push([a]);
                  }
                });

                const rowHeight = Math.max(1, lanes.length) * LANE_HEIGHT + 8;

                return (
                  <Box
                    key={dayIndex}
                    sx={{
                      display: 'flex',
                      borderBottom: '1px solid',
                      borderColor: 'divider',
                      '&:last-child': { borderBottom: 'none' },
                    }}
                  >
                    {/* Day Label Column */}
                    <Box
                      sx={{
                        width: 110,
                        flexShrink: 0,
                        p: 1.5,
                        borderRight: '1px solid',
                        borderColor: 'divider',
                        bgcolor: 'grey.50',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 0.5,
                      }}
                    >
                      <Typography variant="subtitle2" fontWeight={700}>
                        {dayNames[dayIndex]}
                      </Typography>
                      <Chip
                        label={`${dayAssignments.length} class${dayAssignments.length === 1 ? '' : 'es'}`}
                        size="small"
                        variant="outlined"
                        color="primary"
                      />
                    </Box>

                    {/* Timeline Grid */}
                    <Box
                      sx={{
                        position: 'relative',
                        display: 'flex',
                        flexGrow: 1,
                        minHeight: rowHeight,
                      }}
                    >
                      {hoursAxis.map((h) => (
                        <Box
                          key={`${dayIndex}-${h}`}
                          sx={{
                            width: HOUR_WIDTH,
                            flexShrink: 0,
                            minHeight: rowHeight,
                            borderRight: '1px solid',
                            borderColor: 'divider',
                            '&:last-child': { borderRight: 'none' },
                          }}
                        />
                      ))}

                      {lanes.map((lane, laneIdx) =>
                        lane.map((assignment) => {
                          const startM = Math.max(
                            GRID_START_HOUR * 60,
                            toMins(assignment.timeSlot?.startTime)
                          );
                          const endM = Math.min(
                            GRID_END_HOUR * 60,
                            Math.max(startM + 30, toMins(assignment.timeSlot?.endTime))
                          );
                          const left = ((startM - GRID_START_HOUR * 60) / 60) * HOUR_WIDTH + 3;
                          const width = Math.max(
                            72,
                            ((endM - startM) / 60) * HOUR_WIDTH - 6
                          );
                          const top = laneIdx * LANE_HEIGHT + 4;

                          return (
                            <Card
                              key={assignment.id}
                              variant="outlined"
                              onClick={() => handleEditClick(assignment)}
                              sx={{
                                position: 'absolute',
                                top,
                                left,
                                width,
                                height: LANE_HEIGHT - 8,
                                cursor: 'pointer',
                                borderLeft: 4,
                                borderLeftColor: assignment.faculty
                                  ? 'primary.main'
                                  : 'warning.main',
                                overflow: 'hidden',
                                '&:hover': { boxShadow: 3, zIndex: 2 },
                              }}
                            >
                              <CardContent sx={{ p: 1, '&:last-child': { pb: 1 } }}>
                                <Box display="flex" justifyContent="space-between" alignItems="center" gap={0.5}>
                                  <Typography variant="caption" fontWeight={700} color="primary" noWrap>
                                    {assignment.course?.code}
                                    {getAssignmentSectionCode(assignment)
                                      ? ` • ${getAssignmentSectionCode(assignment)}`
                                      : ''}
                                  </Typography>
                                  <Chip
                                    label={assignment.status}
                                    size="small"
                                    color={getStatusColor(assignment.status) as any}
                                    sx={{ height: 18, fontSize: '0.65rem' }}
                                  />
                                </Box>
                                <Typography variant="caption" color="text.secondary" display="block" noWrap>
                                  {formatTime(assignment.timeSlot?.startTime)} –{' '}
                                  {formatTime(assignment.timeSlot?.endTime)}
                                  {assignment.room ? ` • ${assignment.room}` : ''}
                                </Typography>
                                <Typography
                                  variant="caption"
                                  display="block"
                                  noWrap
                                  color={
                                    assignment.faculty
                                      ? 'text.primary'
                                      : assignment.notes?.toLowerCase().includes('servicing')
                                      ? 'info.main'
                                      : 'warning.main'
                                  }
                                  fontWeight={assignment.faculty ? 500 : 600}
                                >
                                  {assignment.faculty
                                    ? `${assignment.faculty.firstName} ${assignment.faculty.lastName}`
                                    : assignment.notes?.toLowerCase().includes('servicing')
                                    ? 'Servicing Subject'
                                    : 'Unassigned'}
                                </Typography>
                                {renderConnectedBadge(assignment, true)}
                              </CardContent>
                            </Card>
                          );
                        })
                      )}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Paper>
        );
      })() : (
      /* Assignments Table */
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell sortDirection={sortBy === 'faculty' ? sortOrder : false}>
                <TableSortLabel
                  active={sortBy === 'faculty'}
                  direction={sortBy === 'faculty' ? sortOrder : 'asc'}
                  onClick={() => handleSort('faculty')}
                >
                  Faculty
                </TableSortLabel>
              </TableCell>
              <TableCell sortDirection={sortBy === 'course' ? sortOrder : false}>
                <TableSortLabel
                  active={sortBy === 'course'}
                  direction={sortBy === 'course' ? sortOrder : 'asc'}
                  onClick={() => handleSort('course')}
                >
                  Course
                </TableSortLabel>
              </TableCell>
              <TableCell sortDirection={sortBy === 'section' ? sortOrder : false}>
                <TableSortLabel
                  active={sortBy === 'section'}
                  direction={sortBy === 'section' ? sortOrder : 'asc'}
                  onClick={() => handleSort('section')}
                >
                  Section
                </TableSortLabel>
              </TableCell>
              <TableCell sortDirection={sortBy === 'type' ? sortOrder : false}>
                <TableSortLabel
                  active={sortBy === 'type'}
                  direction={sortBy === 'type' ? sortOrder : 'asc'}
                  onClick={() => handleSort('type')}
                >
                  Type
                </TableSortLabel>
              </TableCell>
              <TableCell sortDirection={sortBy === 'schedule' ? sortOrder : false}>
                <TableSortLabel
                  active={sortBy === 'schedule'}
                  direction={sortBy === 'schedule' ? sortOrder : 'asc'}
                  onClick={() => handleSort('schedule')}
                >
                  Schedule
                </TableSortLabel>
              </TableCell>
              <TableCell sortDirection={sortBy === 'room' ? sortOrder : false}>
                <TableSortLabel
                  active={sortBy === 'room'}
                  direction={sortBy === 'room' ? sortOrder : 'asc'}
                  onClick={() => handleSort('room')}
                >
                  Room
                </TableSortLabel>
              </TableCell>
              <TableCell sortDirection={sortBy === 'hours' ? sortOrder : false}>
                <TableSortLabel
                  active={sortBy === 'hours'}
                  direction={sortBy === 'hours' ? sortOrder : 'asc'}
                  onClick={() => handleSort('hours')}
                >
                  Load Hours
                </TableSortLabel>
              </TableCell>
              <TableCell sortDirection={sortBy === 'status' ? sortOrder : false}>
                <TableSortLabel
                  active={sortBy === 'status'}
                  direction={sortBy === 'status' ? sortOrder : 'asc'}
                  onClick={() => handleSort('status')}
                >
                  Status
                </TableSortLabel>
              </TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {[...filteredAssignments]
              .sort((a, b) => {
                const dir = sortOrder === 'asc' ? 1 : -1;
                const statusRank: Record<string, number> = {
                  Proposed: 0,
                  Approved: 1,
                  Active: 2,
                  Completed: 3,
                };
                switch (sortBy) {
                  case 'faculty': {
                    const fa = a.faculty ? `${a.faculty.firstName} ${a.faculty.lastName}` : 'zzz';
                    const fb = b.faculty ? `${b.faculty.firstName} ${b.faculty.lastName}` : 'zzz';
                    return fa.localeCompare(fb) * dir;
                  }
                  case 'course':
                    return (a.course?.code || '').localeCompare(b.course?.code || '') * dir;
                  case 'section':
                    return getAssignmentSectionCode(a).localeCompare(getAssignmentSectionCode(b)) * dir;
                  case 'type': {
                    const ta = a.isSubstitution ? 'Temporary Substitution' : a.type;
                    const tb = b.isSubstitution ? 'Temporary Substitution' : b.type;
                    return ta.localeCompare(tb) * dir;
                  }
                  case 'schedule': {
                    const da = a.timeSlot?.dayOfWeek ?? 9;
                    const db = b.timeSlot?.dayOfWeek ?? 9;
                    if (da !== db) return (da - db) * dir;
                    return (a.timeSlot?.startTime || '').localeCompare(b.timeSlot?.startTime || '') * dir;
                  }
                  case 'room':
                    return (a.room || 'TBD').localeCompare(b.room || 'TBD') * dir;
                  case 'hours':
                    return (Number(a.contactHours || 0) - Number(b.contactHours || 0)) * dir;
                  case 'status': {
                    const ra = statusRank[a.status] ?? 99;
                    const rb = statusRank[b.status] ?? 99;
                    if (ra !== rb) return (ra - rb) * dir;
                    return (a.course?.code || '').localeCompare(b.course?.code || '');
                  }
                  default:
                    return 0;
                }
              })
              .map((assignment) => (
              <TableRow key={assignment.id}>
                <TableCell>
                  <Typography
                    variant="body2"
                    fontWeight="medium"
                    color={
                      assignment.faculty
                        ? 'text.primary'
                        : assignment.notes?.toLowerCase().includes('servicing')
                        ? 'info.main'
                        : 'warning.main'
                    }
                  >
                    {assignment.faculty
                      ? `${assignment.faculty.firstName} ${assignment.faculty.lastName}`
                      : assignment.notes?.toLowerCase().includes('servicing')
                      ? 'Servicing Subject (Other College)'
                      : 'Unassigned (Click Edit to Assign)'}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {assignment.faculty?.employeeId || 'N/A'}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2" fontWeight="medium">
                    {assignment.course?.code || 'Unknown'}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {assignment.course?.name || 'Course name not available'}
                  </Typography>
                </TableCell>
                <TableCell>
                  {assignment.sectionEntity ? (
                    <Box>
                      <Typography variant="body2" fontWeight="medium">
                        {assignment.sectionEntity.sectionCode}
                      </Typography>
                      <Chip 
                        label={assignment.sectionEntity.status} 
                        size="small" 
                        color={assignment.sectionEntity.status === 'Assigned' ? 'success' : 'default'} 
                      />
                    </Box>
                  ) : (
                    <Box>
                      <Typography variant="body2" color="textSecondary">
                        {assignment.section || 'No section'}
                      </Typography>
                      <Typography variant="caption" color="textSecondary">
                        (Not linked)
                      </Typography>
                    </Box>
                  )}
                </TableCell>
                <TableCell>
                  <Chip
                    label={assignment.isSubstitution ? 'Temporary Substitution' : assignment.type}
                    color={getTypeColor(assignment.isSubstitution ? 'Temporary' : assignment.type) as any}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {dayNames[assignment.timeSlot.dayOfWeek]}
                  </Typography>
                  <Typography variant="caption" color="textSecondary" display="block">
                    {formatTime(assignment.timeSlot.startTime)} - {formatTime(assignment.timeSlot.endTime)}
                  </Typography>
                  {renderConnectedBadge(assignment, false)}
                </TableCell>
                <TableCell>{assignment.room || 'TBD'}</TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {assignment.creditHours} credits
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {assignment.contactHours} contact hrs
                  </Typography>
                </TableCell>
                <TableCell>
                  <Chip
                    label={assignment.status}
                    color={getStatusColor(assignment.status) as any}
                    size="small"
                  />
                </TableCell>
                <TableCell align="center">
                  {assignment.status === 'Proposed' && (
                    <Button
                      size="small"
                      variant="outlined"
                      color="primary"
                      onClick={() => handleApprove(assignment.id)}
                    >
                      Approve
                    </Button>
                  )}
                  <IconButton
                    size="small"
                    sx={{ ml: 1 }}
                    onClick={() => handleEditClick(assignment)}
                    title="Edit assignment"
                  >
                    <EditIcon />
                  </IconButton>
                  <IconButton
                    size="small"
                    color="info"
                    sx={{ ml: 0.5 }}
                    onClick={() => handleCopyAssignment(assignment)}
                    title="Copy subject to another section"
                  >
                    <CopyIcon />
                  </IconButton>
                  <IconButton
                    size="small"
                    color="error"
                    sx={{ ml: 0.5 }}
                    onClick={() => handleDeleteAssignment(assignment.id)}
                    title="Delete assignment"
                  >
                    <DeleteIcon />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      )}

      {/* Create Assignment Dialog */}
      {dialogOpen && (
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="lg" fullWidth>
        <DialogTitle>
          Create New Assignment
        </DialogTitle>
        <form onSubmit={handleSubmit(onSubmit, onInvalidCreate)}>
          <DialogContent>
            {dialogError && (
              <Alert severity="error" sx={{ mb: 2 }} onClose={() => setDialogError('')}>
                {dialogError}
              </Alert>
            )}
            <Stepper activeStep={activeStep} orientation="vertical">
              {/* Step 1: Select Term, Faculty & Course */}
              <Step>
                <StepLabel>Select Term, Faculty & Course</StepLabel>
                <StepContent TransitionProps={{ unmountOnExit: false }}>
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                      <Controller
                        name="semester"
                        control={control}
                        rules={{ required: 'Semester is required' }}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            select
                            label="Semester"
                            error={!!errors.semester}
                            helperText={errors.semester?.message}
                          >
                            <MenuItem value="First">First</MenuItem>
                            <MenuItem value="Second">Second</MenuItem>
                            <MenuItem value="Summer">Summer</MenuItem>
                          </TextField>
                        )}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Controller
                        name="academicYear"
                        control={control}
                        rules={{ required: 'Academic year is required' }}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            select
                            label="Academic Year"
                            error={!!errors.academicYear}
                            helperText={errors.academicYear?.message}
                          >
                            {academicYearOptions.map((year) => (
                              <MenuItem key={year} value={year}>{year}</MenuItem>
                            ))}
                          </TextField>
                        )}
                      />
                    </Grid>
                    <Grid item xs={12}>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={isServicingSubject}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setIsServicingSubject(checked);
                              if (checked) {
                                setValue('facultyId', '');
                                setSelectedFaculty(null);
                              }
                            }}
                          />
                        }
                        label="Servicing Subject (Other College — No Faculty Required)"
                      />
                    </Grid>
                    <Grid item xs={12}>
                      <Controller
                        name="facultyId"
                        control={control}
                        rules={{
                          validate: (val) =>
                            isServicingSubject || Boolean(val) || 'Faculty is required',
                        }}
                        render={({ field }) => (
                          <Autocomplete
                            disabled={isServicingSubject}
                            options={facultyList}
                            value={facultyList.find((opt) => opt.value === field.value) || null}
                            onBlur={field.onBlur}
                            getOptionLabel={(option) => option.label}
                            isOptionEqualToValue={(option, value) => option.value === value.value}
                            onChange={(_, newValue) => {
                              field.onChange(newValue?.value || '');
                            }}
                            renderInput={(params) => (
                              <TextField
                                {...params}
                                label={
                                  isServicingSubject
                                    ? 'Select Faculty (Not required for servicing subject)'
                                    : 'Select Faculty'
                                }
                                error={!isServicingSubject && !!errors.facultyId}
                                helperText={
                                  isServicingSubject
                                    ? 'Handled by another college'
                                    : errors.facultyId?.message
                                }
                                fullWidth
                              />
                            )}
                            renderOption={(props, option) => (
                              <Box component="li" {...props}>
                                <Box>
                                  <Typography variant="body1">
                                    {option.firstName} {option.lastName} — {option.termHours}h
                                  </Typography>
                                  <Typography variant="caption" color="textSecondary">
                                    {option.employeeId} • {option.type} • {option.department}
                                  </Typography>
                                </Box>
                              </Box>
                            )}
                          />
                        )}
                      />
                    </Grid>
                    
                    {selectedFaculty && (
                      <Grid item xs={12}>
                        <Card variant="outlined">
                          <CardContent>
                            <Typography variant="subtitle2" gutterBottom>
                              Faculty Load Information
                            </Typography>
                            <Grid container spacing={2}>
                              <Grid item xs={6}>
                                <Typography variant="body2">
                                  Current Regular Load: {selectedFaculty.currentRegularLoad} hrs
                                </Typography>
                              </Grid>
                              <Grid item xs={6}>
                                <Typography variant="body2">
                                  Current Extra Load: {selectedFaculty.currentExtraLoad} hrs
                                </Typography>
                              </Grid>
                              <Grid item xs={6}>
                                <Typography variant="body2">
                                  Max Regular: {getLoadLimitForType(selectedFaculty.type).regular} hrs
                                </Typography>
                              </Grid>
                              <Grid item xs={6}>
                                <Typography variant="body2">
                                  Max Extra: {getLoadLimitForType(selectedFaculty.type).extra} hrs
                                </Typography>
                              </Grid>
                            </Grid>
                            {selectedFaculty.consecutiveLowRatings >= 2 && (
                              <Alert severity="warning" sx={{ mt: 1 }}>
                                This faculty member is restricted from extra load assignments due to consecutive low ITEES ratings.
                              </Alert>
                            )}
                          </CardContent>
                        </Card>
                      </Grid>
                    )}
                    
                    <Grid item xs={12}>
                      <Controller
                        name="courseId"
                        control={control}
                        rules={{ required: 'Course is required' }}
                        render={({ field }) => (
                          <Autocomplete
                            options={courseList}
                            value={courseList.find((opt) => opt.value === field.value) || null}
                            onBlur={field.onBlur}
                            getOptionLabel={(option) => option.label}
                            isOptionEqualToValue={(option, value) => option.value === value.value}
                            onChange={(_, newValue) => {
                              field.onChange(newValue?.value || '');
                            }}
                            renderInput={(params) => (
                              <TextField
                                {...params}
                                label="Select Course"
                                error={!!errors.courseId}
                                helperText={errors.courseId?.message}
                                fullWidth
                              />
                            )}
                            renderOption={(props, option) => (
                              <Box component="li" {...props}>
                                <Box>
                                  <Typography variant="body1">
                                    {option.code} - {option.name}
                                  </Typography>
                                  <Typography variant="caption" color="textSecondary">
                                    {option.credits} credits • {option.contactHours} contact hrs • {option.department}
                                  </Typography>
                                </Box>
                              </Box>
                            )}
                          />
                        )}
                      />
                    </Grid>
                    
                    <Grid item xs={12} sm={6}>
                      <Controller
                        name="type"
                        control={control}
                        rules={{ required: 'Load type is required' }}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            select
                            label="Load Type"
                            error={!!errors.type}
                            helperText={errors.type?.message}
                          >
                            {loadTypes.map((option) => (
                              <MenuItem key={option.value} value={option.value}>
                                {option.label}
                              </MenuItem>
                            ))}
                          </TextField>
                        )}
                      />
                    </Grid>

                    <Grid item xs={12} sm={6}>
                      <Controller
                        name="section"
                        control={control}
                        render={({ field }) => (
                          <Autocomplete
                            freeSolo
                            options={sectionOptions}
                            value={field.value || ''}
                            onChange={(_, newValue) => field.onChange(newValue || '')}
                            onInputChange={(_, newInputValue) => field.onChange(newInputValue)}
                            renderInput={(params) => (
                              <TextField
                                {...params}
                                fullWidth
                                label="Section (Select or Type)"
                                placeholder="e.g., DCPET 1-1"
                                helperText="Select an existing section or type a new one"
                              />
                            )}
                          />
                        )}
                      />
                    </Grid>
                  </Grid>
                  
                  <Box sx={{ mt: 2 }}>
                    <Button
                      variant="contained"
                      onClick={handleNext}
                      disabled={(!isServicingSubject && !watchedFacultyId) || !watchedCourseId || !watchedType}
                    >
                      Next
                    </Button>
                  </Box>
                </StepContent>
              </Step>

              {/* Step 2: Configure Time Slot */}
              <Step>
                <StepLabel>Configure Time Slot</StepLabel>
                <StepContent TransitionProps={{ unmountOnExit: false }}>
                  {referenceNotice && (
                    <Alert severity="info" sx={{ mb: 2 }}>
                      {referenceNotice}
                    </Alert>
                  )}
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={4}>
                      <Controller
                        name="dayOfWeek"
                        control={control}
                        rules={{ required: 'Day is required' }}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            select
                            label="Day of Week"
                            error={!!errors.dayOfWeek}
                            helperText={errors.dayOfWeek?.message}
                          >
                            {dayNames.map((day, index) => (
                              <MenuItem key={index} value={index}>
                                {day}
                              </MenuItem>
                            ))}
                          </TextField>
                        )}
                      />
                    </Grid>
                    
                    <Grid item xs={12} sm={4}>
                      <Controller
                        name="startTime"
                        control={control}
                        rules={{ required: 'Start time is required' }}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            select
                            label="Start Time"
                            error={!!errors.startTime}
                            helperText={errors.startTime?.message}
                          >
                            {availableTimeSlots.map((slot) => (
                              <MenuItem key={slot.value} value={slot.value}>
                                {slot.label}
                              </MenuItem>
                            ))}
                          </TextField>
                        )}
                      />
                    </Grid>
                    
                    <Grid item xs={12} sm={4}>
                      <Controller
                        name="endTime"
                        control={control}
                        rules={{ required: 'End time is required' }}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            select
                            label="End Time"
                            error={!!errors.endTime}
                            helperText={errors.endTime?.message}
                          >
                            {availableTimeSlots.map((slot) => (
                              <MenuItem key={slot.value} value={slot.value}>
                                {slot.label}
                              </MenuItem>
                            ))}
                          </TextField>
                        )}
                      />
                    </Grid>

                    {additionalTimeSlots.map((extraSlot, idx) => (
                      <React.Fragment key={idx}>
                        <Grid item xs={12} sm={4}>
                          <TextField
                            fullWidth
                            select
                            label={`Day ${idx + 2}`}
                            value={extraSlot.dayOfWeek}
                            onChange={(e) => {
                              const next = [...additionalTimeSlots];
                              next[idx] = { ...next[idx], dayOfWeek: Number(e.target.value) };
                              setAdditionalTimeSlots(next);
                            }}
                          >
                            {dayNames.map((day, index) => (
                              <MenuItem key={index} value={index}>
                                {day}
                              </MenuItem>
                            ))}
                          </TextField>
                        </Grid>
                        <Grid item xs={12} sm={3}>
                          <TextField
                            fullWidth
                            select
                            label="Start Time"
                            value={extraSlot.startTime}
                            onChange={(e) => {
                              const next = [...additionalTimeSlots];
                              next[idx] = { ...next[idx], startTime: e.target.value };
                              setAdditionalTimeSlots(next);
                            }}
                          >
                            {availableTimeSlots.map((slot) => (
                              <MenuItem key={slot.value} value={slot.value}>
                                {slot.label}
                              </MenuItem>
                            ))}
                          </TextField>
                        </Grid>
                        <Grid item xs={12} sm={4}>
                          <TextField
                            fullWidth
                            select
                            label="End Time"
                            value={extraSlot.endTime}
                            onChange={(e) => {
                              const next = [...additionalTimeSlots];
                              next[idx] = { ...next[idx], endTime: e.target.value };
                              setAdditionalTimeSlots(next);
                            }}
                          >
                            {availableTimeSlots.map((slot) => (
                              <MenuItem key={slot.value} value={slot.value}>
                                {slot.label}
                              </MenuItem>
                            ))}
                          </TextField>
                        </Grid>
                        <Grid item xs={12} sm={1} display="flex" alignItems="center">
                          <IconButton
                            color="error"
                            onClick={() =>
                              setAdditionalTimeSlots(additionalTimeSlots.filter((_, i) => i !== idx))
                            }
                            title="Remove day"
                          >
                            <DeleteIcon />
                          </IconButton>
                        </Grid>
                      </React.Fragment>
                    ))}

                    <Grid item xs={12}>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<AddIcon />}
                        onClick={() => {
                          const slots = getAllConfiguredSlots();
                          const lastSlot = slots[slots.length - 1];
                          const nextDay = lastSlot.dayOfWeek >= 5 ? 1 : lastSlot.dayOfWeek + 2 > 6 ? lastSlot.dayOfWeek + 1 : lastSlot.dayOfWeek + 2;
                          const requiredHours = getCourseRequiredHours(selectedCourse);
                          const usedHours = slots.reduce((sum, s) => sum + Math.max(0, getDurationHours(s.startTime, s.endTime)), 0);
                          const remaining = Math.max(1, requiredHours > 0 ? requiredHours - usedHours : 3);
                          const start = lastSlot.startTime || '09:00';
                          setAdditionalTimeSlots([
                            ...additionalTimeSlots,
                            {
                              dayOfWeek: nextDay,
                              startTime: start,
                              endTime: addHoursToTime(start, remaining),
                            },
                          ]);
                        }}
                      >
                        Add Another Day
                      </Button>
                    </Grid>
                    
                    <Grid item xs={12}>
                      <Controller
                        name="room"
                        control={control}
                        render={({ field }) => {
                          const slots = getAllConfiguredSlots();
                          const targetSem = watchedSemester || filters.semester;
                          const targetYear = watchedAcademicYear || filters.academicYear;
                          const currentVal = field.value || 'TBA';
                          const selectedConflict = getRoomConflict(currentVal, slots, targetSem, targetYear);
                          const availableCount = rooms.filter(
                            (r) => !getRoomConflict(r.code, slots, targetSem, targetYear)
                          ).length;

                          return (
                            <TextField
                              {...field}
                              select
                              fullWidth
                              label="Room"
                              value={currentVal}
                              error={!!selectedConflict}
                              helperText={
                                selectedConflict
                                  ? `Conflict: ${selectedConflict}`
                                  : `${availableCount} of ${rooms.length} room(s) available for the selected schedule (or choose TBA)`
                              }
                            >
                              <MenuItem value="TBA">TBA (To Be Announced)</MenuItem>
                              {rooms.map((r) => {
                                const conflict = getRoomConflict(r.code, slots, targetSem, targetYear);
                                return (
                                  <MenuItem
                                    key={r.id}
                                    value={r.code}
                                    disabled={!!conflict && currentVal !== r.code}
                                  >
                                    <Box display="flex" justifyContent="space-between" alignItems="center" width="100%" gap={1}>
                                      <span>
                                        {r.code}
                                        {r.name ? ` — ${r.name}` : ''}
                                        {r.type ? ` (${r.type})` : ''}
                                      </span>
                                      <Chip
                                        size="small"
                                        label={conflict ? `Conflict: ${conflict}` : 'Available'}
                                        color={conflict ? 'error' : 'success'}
                                        variant={conflict ? 'filled' : 'outlined'}
                                      />
                                    </Box>
                                  </MenuItem>
                                );
                              })}
                            </TextField>
                          );
                        }}
                      />
                    </Grid>
                  </Grid>

                  {selectedCourse && (() => {
                    const slots = getAllConfiguredSlots();
                    const requiredHours = getCourseRequiredHours(selectedCourse);
                    const hasInvalidOrder = slots.some((s) => getDurationHours(s.startTime, s.endTime) <= 0);
                    const hasOverlap = hasOverlappingConfiguredSlots(slots);
                    const selectedHours = slots.reduce((sum, s) => sum + Math.max(0, getDurationHours(s.startTime, s.endTime)), 0);
                    const isOver = requiredHours > 0 && selectedHours > requiredHours;
                    const isPartial = !hasInvalidOrder && !hasOverlap && !isOver && requiredHours > 0 && selectedHours < requiredHours;
                    return (
                      <Alert
                        severity={hasInvalidOrder || hasOverlap || isOver ? 'error' : isPartial ? 'warning' : 'success'}
                        sx={{ mt: 2 }}
                      >
                        {hasInvalidOrder
                          ? 'Every day slot must have an end time after its start time.'
                          : hasOverlap
                          ? 'Two or more configured day slots overlap on the same day.'
                          : isOver
                          ? `Total selected time (${selectedHours}h) exceeds ${selectedCourse.code} required ${requiredHours}h (Lec: ${Number(selectedCourse.lectureHours || 0)}h, Lab: ${Number(selectedCourse.laboratoryHours || 0)}h).`
                          : isPartial
                          ? `Total selected is ${selectedHours}h of ${requiredHours}h required for ${selectedCourse.code} (Lec: ${Number(selectedCourse.lectureHours || 0)}h, Lab: ${Number(selectedCourse.laboratoryHours || 0)}h). You can click "Add Another Day" to allocate the remaining ${requiredHours - selectedHours}h.`
                          : `Total selected matches ${selectedCourse.code} required hours (${requiredHours}h: Lec ${Number(selectedCourse.lectureHours || 0)}h, Lab ${Number(selectedCourse.laboratoryHours || 0)}h).`}
                      </Alert>
                    );
                  })()}
                  
                  <Box sx={{ mt: 2 }}>
                    <Button onClick={handleBack} sx={{ mr: 1 }}>
                      Back
                    </Button>
                    <Button
                      variant="contained"
                      onClick={handleNext}
                      disabled={(() => {
                        const slots = getAllConfiguredSlots();
                        const totalHours = slots.reduce((sum, s) => sum + getDurationHours(s.startTime, s.endTime), 0);
                        const requiredHours = getCourseRequiredHours(selectedCourse);
                        return (
                          slots.some(
                            (s) =>
                              (s.dayOfWeek !== 0 && !s.dayOfWeek) ||
                              !s.startTime ||
                              !s.endTime ||
                              getDurationHours(s.startTime, s.endTime) <= 0
                          ) ||
                          hasOverlappingConfiguredSlots(slots) ||
                          (requiredHours > 0 && totalHours > requiredHours)
                        );
                      })()}
                    >
                      Next
                    </Button>
                  </Box>
                </StepContent>
              </Step>

              {/* Step 3: Validate Assignment */}
              <Step>
                <StepLabel>Validate Assignment</StepLabel>
                <StepContent>
                  {validationResult ? (
                    <Box>
                      {validationResult.valid ? (
                        <Alert severity="success" sx={{ mb: 2 }}>
                          <Typography variant="h6">✅ Assignment is valid!</Typography>
                          <Typography variant="body2">
                            This assignment meets all constraints and can be created.
                          </Typography>
                        </Alert>
                      ) : (
                        <Alert severity="error" sx={{ mb: 2 }}>
                          <Typography variant="h6">❌ Assignment validation failed</Typography>
                          <Typography variant="body2" component="div">
                            {validationResult.errors && validationResult.errors.length > 0 ? (
                              <>
                                The following issues were found:
                                <ul>
                                  {validationResult.errors.map((error: string, index: number) => (
                                    <li key={index}>{error}</li>
                                  ))}
                                </ul>
                              </>
                            ) : (
                              'No specific errors provided. Please check your assignment details and try again.'
                            )}
                          </Typography>
                        </Alert>
                      )}
                      
                      <Card variant="outlined" sx={{ mt: 2 }}>
                        <CardContent>
                          <Typography variant="subtitle1" gutterBottom>
                            Assignment Summary
                          </Typography>
                          <Grid container spacing={2}>
                            <Grid item xs={6}>
                              <Typography variant="body2">
                                <strong>Faculty:</strong>{' '}
                                {isServicingSubject
                                  ? 'Servicing Subject (Other College)'
                                  : `${selectedFaculty?.firstName || ''} ${selectedFaculty?.lastName || ''}`}
                              </Typography>
                            </Grid>
                            <Grid item xs={6}>
                              <Typography variant="body2">
                                <strong>Course:</strong> {selectedCourse?.code} - {selectedCourse?.name}
                              </Typography>
                            </Grid>
                            <Grid item xs={6}>
                              <Typography variant="body2">
                                <strong>Type:</strong> {watchedType}
                              </Typography>
                            </Grid>
                            <Grid item xs={6}>
                              <Typography variant="body2">
                                <strong>Term:</strong> {watchedSemester} Semester, {watchedAcademicYear}
                              </Typography>
                            </Grid>
                            <Grid item xs={6}>
                              <Typography variant="body2">
                                <strong>Schedule:</strong>{' '}
                                {getAllConfiguredSlots()
                                  .map((s) => `${dayNames[s.dayOfWeek]} ${formatTime(s.startTime)} - ${formatTime(s.endTime)}`)
                                  .join(' • ')}
                              </Typography>
                            </Grid>
                            <Grid item xs={6}>
                              <Typography variant="body2">
                                <strong>Credit Hours:</strong> {selectedCourse?.credits}
                              </Typography>
                            </Grid>
                            <Grid item xs={6}>
                              <Typography variant="body2">
                                <strong>Contact Hours:</strong> {selectedCourse?.contactHours}
                              </Typography>
                            </Grid>
                          </Grid>
                        </CardContent>
                      </Card>
                    </Box>
                  ) : (
                    <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
                      <CircularProgress />
                      <Typography variant="body2" sx={{ ml: 2 }}>
                        Validating assignment...
                      </Typography>
                    </Box>
                  )}
                  
                  <Box sx={{ mt: 2 }}>
                    <Button onClick={handleBack} sx={{ mr: 1 }}>
                      Back
                    </Button>
                    <Button
                      variant="contained"
                      onClick={handleNext}
                      disabled={!validationResult?.valid}
                    >
                      Next
                    </Button>
                  </Box>
                </StepContent>
              </Step>

              {/* Step 4: Review & Submit */}
              <Step>
                <StepLabel>Review & Submit</StepLabel>
                <StepContent>
                  <Grid container spacing={2}>
                    <Grid item xs={12}>
                      <Card variant="outlined">
                        <CardContent>
                          <Typography variant="subtitle2" gutterBottom>
                            Ready to Create {getAllConfiguredSlots().length > 1 ? `${getAllConfiguredSlots().length} Split-Day Assignments` : 'Assignment'}
                          </Typography>
                          <Typography variant="body2" color="textSecondary">
                            <strong>Term:</strong> {watchedSemester} Semester, {watchedAcademicYear} •{' '}
                            <strong>Faculty:</strong>{' '}
                            {isServicingSubject
                              ? 'Servicing Subject (Other College)'
                              : `${selectedFaculty?.firstName || ''} ${selectedFaculty?.lastName || ''}`}{' '}
                            •{' '}
                            <strong>Subject:</strong> {selectedCourse?.code} - {selectedCourse?.name}
                            {watch('section') ? ` • Section: ${watch('section')}` : ''}
                          </Typography>
                          <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5 }}>
                            <strong>Schedule:</strong>{' '}
                            {getAllConfiguredSlots()
                              .map((s) => `${dayNames[s.dayOfWeek]} ${formatTime(s.startTime)} - ${formatTime(s.endTime)} (${getDurationHours(s.startTime, s.endTime)}h)`)
                              .join(' | ')}
                          </Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                    
                    <Grid item xs={12}>
                      <Controller
                        name="notes"
                        control={control}
                        render={({ field }) => (
                          <TextField
                            {...field}
                            fullWidth
                            multiline
                            rows={3}
                            label="Notes (Optional)"
                            placeholder="Any additional notes or special requirements..."
                          />
                        )}
                      />
                    </Grid>
                  </Grid>
                  
                  <Box sx={{ mt: 2 }}>
                    <Button onClick={handleBack} sx={{ mr: 1 }}>
                      Back
                    </Button>
                    <Button
                      type="submit"
                      variant="contained"
                      color="primary"
                      disabled={submittingCreate}
                      startIcon={submittingCreate ? <CircularProgress size={16} color="inherit" /> : undefined}
                    >
                      {submittingCreate ? 'Creating...' : 'Create Assignment'}
                    </Button>
                  </Box>
                </StepContent>
              </Step>
            </Stepper>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseDialog}>Cancel</Button>
          </DialogActions>
        </form>
      </Dialog>
      )}

      {/* Edit Assignment Dialog */}
      {editDialogOpen && (
      <Dialog open={editDialogOpen} onClose={handleEditClose} maxWidth="md" fullWidth>
        <form onSubmit={handleSubmit(handleEditSubmit)}>
          <DialogTitle>Edit Assignment</DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12} md={6}>
                <Controller
                  name="facultyId"
                  control={control}
                  defaultValue={editingAssignment?.facultyId || ''}
                  render={({ field }) => (
                    <Autocomplete
                      options={facultyList}
                      getOptionLabel={(option) => option.label || ''}
                      isOptionEqualToValue={(option, value) => option.id === value.id}
                      value={facultyList.find(f => f.id === field.value) || null}
                      onBlur={field.onBlur}
                      onChange={(_, newValue) => {
                        field.onChange(newValue?.id || '');
                      }}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label="Faculty (Optional for Servicing Subject)"
                          error={!!errors.facultyId}
                          helperText={errors.facultyId?.message || 'Leave blank for servicing subjects (other college)'}
                        />
                      )}
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12} md={6}>
                <Controller
                  name="courseId"
                  control={control}
                  defaultValue={editingAssignment?.courseId || ''}
                  rules={{ required: 'Course is required' }}
                  render={({ field }) => (
                    <Autocomplete
                      disabled
                      options={courseList}
                      getOptionLabel={(option) => option.label || ''}
                      isOptionEqualToValue={(option, value) => option.id === value.id}
                      value={courseList.find(c => c.id === field.value) || null}
                      onBlur={field.onBlur}
                      onChange={(_, newValue) => {
                        field.onChange(newValue?.id || '');
                      }}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label="Course"
                          required
                          helperText={errors.courseId?.message || 'Course/subject is fixed when updating an assignment'}
                          error={!!errors.courseId}
                        />
                      )}
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12} md={6}>
                <Controller
                  name="type"
                  control={control}
                  defaultValue={editingAssignment?.isSubstitution ? 'Temporary' : editingAssignment?.type || 'Regular'}
                  rules={{ required: 'Type is required' }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      select
                      fullWidth
                      label="Assignment Type"
                      error={!!errors.type}
                      helperText={errors.type?.message}
                    >
                      {loadTypes.map((option) => (
                        <MenuItem key={option.value} value={option.value}>
                          {option.label}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Grid>

              <Grid item xs={12} md={6}>
                <Controller
                  name="dayOfWeek"
                  control={control}
                  defaultValue={editingAssignment?.timeSlot?.dayOfWeek || 1}
                  rules={{ required: 'Day is required' }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      select
                      fullWidth
                      label="Day of Week"
                      error={!!errors.dayOfWeek}
                      helperText={errors.dayOfWeek?.message}
                    >
                      <MenuItem value={1}>Monday</MenuItem>
                      <MenuItem value={2}>Tuesday</MenuItem>
                      <MenuItem value={3}>Wednesday</MenuItem>
                      <MenuItem value={4}>Thursday</MenuItem>
                      <MenuItem value={5}>Friday</MenuItem>
                      <MenuItem value={6}>Saturday</MenuItem>
                    </TextField>
                  )}
                />
              </Grid>

              <Grid item xs={12} md={6}>
                <Controller
                  name="startTime"
                  control={control}
                  defaultValue={editingAssignment?.timeSlot?.startTime || ''}
                  rules={{ required: 'Start time is required' }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      type="time"
                      label="Start Time"
                      InputLabelProps={{ shrink: true }}
                      error={!!errors.startTime}
                      helperText={errors.startTime?.message}
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12} md={6}>
                <Controller
                  name="endTime"
                  control={control}
                  defaultValue={editingAssignment?.timeSlot?.endTime || ''}
                  rules={{ required: 'End time is required' }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      type="time"
                      label="End Time"
                      InputLabelProps={{ shrink: true }}
                      error={!!errors.endTime}
                      helperText={errors.endTime?.message}
                    />
                  )}
                />
              </Grid>

              {editAdditionalTimeSlots.map((extraSlot, idx) => (
                <React.Fragment key={idx}>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      fullWidth
                      select
                      label={`Day ${idx + 2}`}
                      value={extraSlot.dayOfWeek}
                      onChange={(e) => {
                        const next = [...editAdditionalTimeSlots];
                        next[idx] = { ...next[idx], dayOfWeek: Number(e.target.value) };
                        setEditAdditionalTimeSlots(next);
                      }}
                    >
                      {dayNames.map((day, index) => (
                        <MenuItem key={index} value={index}>
                          {day}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid item xs={12} sm={3}>
                    <TextField
                      fullWidth
                      type="time"
                      label="Start Time"
                      InputLabelProps={{ shrink: true }}
                      value={extraSlot.startTime}
                      onChange={(e) => {
                        const next = [...editAdditionalTimeSlots];
                        next[idx] = { ...next[idx], startTime: e.target.value };
                        setEditAdditionalTimeSlots(next);
                      }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      fullWidth
                      type="time"
                      label="End Time"
                      InputLabelProps={{ shrink: true }}
                      value={extraSlot.endTime}
                      onChange={(e) => {
                        const next = [...editAdditionalTimeSlots];
                        next[idx] = { ...next[idx], endTime: e.target.value };
                        setEditAdditionalTimeSlots(next);
                      }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={1} display="flex" alignItems="center">
                    <IconButton
                      color="error"
                      onClick={() =>
                        setEditAdditionalTimeSlots(editAdditionalTimeSlots.filter((_, i) => i !== idx))
                      }
                      title="Remove day"
                    >
                      <DeleteIcon />
                    </IconButton>
                  </Grid>
                </React.Fragment>
              ))}

              <Grid item xs={12}>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<AddIcon />}
                  onClick={() => {
                    const currentSlots = [
                      {
                        dayOfWeek: watchedDayOfWeek ?? 1,
                        startTime: watchedStartTime || '09:00',
                        endTime: watchedEndTime || '12:00',
                      },
                      ...editAdditionalTimeSlots,
                    ];
                    const lastSlot = currentSlots[currentSlots.length - 1];
                    const nextDay =
                      lastSlot.dayOfWeek >= 5
                        ? 1
                        : lastSlot.dayOfWeek + 2 > 6
                        ? lastSlot.dayOfWeek + 1
                        : lastSlot.dayOfWeek + 2;
                    const courseObj =
                      courses.find((c) => c.id === editingAssignment?.courseId) || editingAssignment?.course;
                    const requiredHours = getCourseRequiredHours(courseObj);
                    const usedHours = currentSlots.reduce(
                      (sum, s) => sum + Math.max(0, getDurationHours(s.startTime, s.endTime)),
                      0
                    );
                    const remaining = Math.max(1, requiredHours > 0 ? requiredHours - usedHours : 3);
                    const start = lastSlot.startTime || '09:00';
                    setEditAdditionalTimeSlots([
                      ...editAdditionalTimeSlots,
                      {
                        dayOfWeek: nextDay,
                        startTime: start,
                        endTime: addHoursToTime(start, remaining),
                      },
                    ]);
                  }}
                >
                  Add Another Day
                </Button>
              </Grid>

              <Grid item xs={12} md={6}>
                <Controller
                  name="semester"
                  control={control}
                  defaultValue={editingAssignment?.semester || 'First'}
                  rules={{ required: 'Semester is required' }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      select
                      fullWidth
                      label="Semester"
                      error={!!errors.semester}
                      helperText={errors.semester?.message}
                    >
                      <MenuItem value="First">First</MenuItem>
                      <MenuItem value="Second">Second</MenuItem>
                      <MenuItem value="Summer">Summer</MenuItem>
                    </TextField>
                  )}
                />
              </Grid>

              <Grid item xs={12} md={6}>
                <Controller
                  name="academicYear"
                  control={control}
                  defaultValue={editingAssignment?.academicYear || '2025-2026'}
                  rules={{ required: 'Academic year is required' }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      select
                      fullWidth
                      label="Academic Year"
                      error={!!errors.academicYear}
                      helperText={errors.academicYear?.message}
                    >
                      {academicYearOptions.map((year) => (
                        <MenuItem key={year} value={year}>{year}</MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Grid>

              <Grid item xs={12} md={6}>
                <Controller
                  name="section"
                  control={control}
                  render={({ field }) => (
                    <Autocomplete
                      freeSolo
                      options={sectionOptions}
                      value={field.value || ''}
                      onChange={(_, newValue) => field.onChange(newValue || '')}
                      onInputChange={(_, newInputValue) => field.onChange(newInputValue)}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          fullWidth
                          label="Section (Optional)"
                          placeholder="e.g., DCPET 1-1"
                        />
                      )}
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12} md={6}>
                <Controller
                  name="room"
                  control={control}
                  render={({ field }) => {
                    const currentVal = field.value || 'TBA';
                    const hasCustom =
                      currentVal !== 'TBA' && !rooms.some((r) => r.code === currentVal);
                    const editSlots = [
                      {
                        dayOfWeek: watchedDayOfWeek ?? 1,
                        startTime: watchedStartTime || '09:00',
                        endTime: watchedEndTime || '12:00',
                      },
                      ...editAdditionalTimeSlots,
                    ];
                    const targetSem = watchedSemester || editingAssignment?.semester || filters.semester;
                    const targetYear = watchedAcademicYear || editingAssignment?.academicYear || filters.academicYear;
                    const selectedConflict = getRoomConflict(
                      currentVal,
                      editSlots,
                      targetSem,
                      targetYear,
                      editingAssignment?.id,
                      editingAssignment?.sectionId
                    );
                    const availableCount = rooms.filter(
                      (r) =>
                        !getRoomConflict(
                          r.code,
                          editSlots,
                          targetSem,
                          targetYear,
                          editingAssignment?.id,
                          editingAssignment?.sectionId
                        )
                    ).length;

                    return (
                      <TextField
                        {...field}
                        select
                        fullWidth
                        label="Room"
                        value={currentVal}
                        error={!!selectedConflict}
                        helperText={
                          selectedConflict
                            ? `Conflict: ${selectedConflict}`
                            : `${availableCount} of ${rooms.length} room(s) available for this schedule (or TBA)`
                        }
                      >
                        <MenuItem value="TBA">TBA (To Be Announced)</MenuItem>
                        {hasCustom && (
                          <MenuItem value={currentVal}>{currentVal}</MenuItem>
                        )}
                        {rooms.map((r) => {
                          const conflict = getRoomConflict(
                            r.code,
                            editSlots,
                            targetSem,
                            targetYear,
                            editingAssignment?.id,
                            editingAssignment?.sectionId
                          );
                          return (
                            <MenuItem
                              key={r.id}
                              value={r.code}
                              disabled={!!conflict && currentVal !== r.code}
                            >
                              <Box display="flex" justifyContent="space-between" alignItems="center" width="100%" gap={1}>
                                <span>
                                  {r.code}
                                  {r.name ? ` — ${r.name}` : ''}
                                  {r.type ? ` (${r.type})` : ''}
                                </span>
                                <Chip
                                  size="small"
                                  label={conflict ? `Conflict: ${conflict}` : 'Available'}
                                  color={conflict ? 'error' : 'success'}
                                  variant={conflict ? 'filled' : 'outlined'}
                                />
                              </Box>
                            </MenuItem>
                          );
                        })}
                      </TextField>
                    );
                  }}
                />
              </Grid>

              <Grid item xs={12} md={6}>
                <Controller
                  name="lectureHours"
                  control={control}
                  defaultValue={0}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      type="number"
                      label="Lecture Hours"
                      inputProps={{ min: 0, step: 0.5 }}
                      helperText="Hours allocated for lecture component"
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12} md={6}>
                <Controller
                  name="laboratoryHours"
                  control={control}
                  defaultValue={0}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      type="number"
                      label="Laboratory Hours"
                      inputProps={{ min: 0, step: 0.5 }}
                      helperText="Hours allocated for laboratory component"
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12}>
                <Controller
                  name="notes"
                  control={control}
                  defaultValue=""
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      multiline
                      rows={3}
                      label="Notes (Optional)"
                      placeholder="Any additional notes or special requirements..."
                    />
                  )}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ justifyContent: 'space-between', px: 3, pb: 2 }}>
            <Button
              color="error"
              variant="outlined"
              startIcon={<DeleteIcon />}
              onClick={() => editingAssignment && handleDeleteAssignment(editingAssignment.id, true)}
            >
              Delete Assignment
            </Button>
            <Box display="flex" gap={1}>
              <Button onClick={handleEditClose}>Cancel</Button>
              <Button type="submit" variant="contained" color="primary">
                Update Assignment
              </Button>
            </Box>
          </DialogActions>
        </form>
      </Dialog>
      )}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Assignment"
        message="Are you sure you want to delete this assignment? This action cannot be undone."
        confirmText="Delete"
        confirmColor="error"
        loading={deleting}
        onConfirm={confirmDeleteAssignment}
        onCancel={() => setDeleteTarget(null)}
      />

      <Dialog
        open={Boolean(approveErrorDialog)}
        onClose={() => setApproveErrorDialog(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'error.main' }}>
          <WarningIcon color="error" />
          <span>{approveErrorDialog?.title || 'Approval Blocked'}</span>
        </DialogTitle>
        <DialogContent>
          {approveErrorDialog?.assignmentLabel && (
            <Typography variant="subtitle2" fontWeight={600} gutterBottom>
              {approveErrorDialog.assignmentLabel}
            </Typography>
          )}
          <Alert severity="error" sx={{ mt: 1 }}>
            {approveErrorDialog?.message}
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button variant="contained" onClick={() => setApproveErrorDialog(null)}>
            OK
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Assignments;