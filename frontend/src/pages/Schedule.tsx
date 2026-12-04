import React, { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Grid,
  Alert,
  CircularProgress,
  Chip,
  Tooltip,
  InputAdornment,
  ToggleButton,
  ToggleButtonGroup,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Divider,
} from '@mui/material';
import {
  FilterList as FilterListIcon,
  Search as SearchIcon,
  Download as DownloadIcon,
  Warning as WarningIcon,
  CalendarViewWeek as CalendarIcon,
  TableRows as TableIcon,
  Clear as ClearIcon,
} from '@mui/icons-material';
import FullCalendar from '@fullcalendar/react';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { EventClickArg, EventInput } from '@fullcalendar/core';
import {
  getScheduleCalendar,
  getFaculty,
  getCourses,
  checkScheduleConflicts,
} from '../services/api';
import { useTerm } from '../context/TermContext';

interface ScheduleEvent extends EventInput {
  id: string;
  title: string;
  start: string;
  end: string;
  backgroundColor?: string;
  borderColor?: string;
  extendedProps?: {
    facultyId: string;
    facultyName: string;
    courseId: string;
    courseCode: string;
    courseName?: string;
    type: string;
    room?: string;
    sectionCode?: string;
    sectionId?: string;
    semester?: string;
    academicYear?: string;
    status?: string;
    dayOfWeek?: number;
    startTime?: string;
    endTime?: string;
    isNightSection?: boolean;
    enrolledStudents?: number;
    maxStudents?: number;
    classType?: string;
    hasConflict?: boolean;
    conflictDetails?: string[];
  };
}

interface Conflict {
  assignment1Id?: string;
  assignment2Id?: string;
  faculty: string;
  course1: string;
  course2: string;
  day: number;
  time1: string;
  time2: string;
  section1?: string;
  section2?: string;
  room?: string;
  type?: 'faculty' | 'room';
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const formatTime12h = (timeStr?: string): string => {
  if (!timeStr) return '';
  const [hStr, mStr] = String(timeStr).split(':');
  const h = Number(hStr);
  const m = Number(mStr || 0);
  if (Number.isNaN(h)) return timeStr;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
};

const getEventColor = (type: string): string => {
  switch (type) {
    case 'Regular':
      return '#1976d2';
    case 'Extra':
      return '#ff9800';
    case 'Temporary':
      return '#9c27b0';
    case 'OJT':
      return '#4caf50';
    case 'Seminar':
      return '#00897b';
    default:
      return '#757575';
  }
};

const Schedule: React.FC = () => {
  const { term } = useTerm();
  const [events, setEvents] = useState<ScheduleEvent[]>([]);
  const [allEvents, setAllEvents] = useState<ScheduleEvent[]>([]);
  const [faculty, setFaculty] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [viewMode, setViewMode] = useState<'calendar' | 'table'>('calendar');
  const [selectedEventDetails, setSelectedEventDetails] = useState<ScheduleEvent | null>(null);

  // Filter states (always visible, synced with current default term)
  const [searchQuery, setSearchQuery] = useState('');
  const [filterFaculty, setFilterFaculty] = useState<string>('');
  const [filterCourse, setFilterCourse] = useState<string>('');
  const [filterSection, setFilterSection] = useState<string>('');
  const [filterRoom, setFilterRoom] = useState<string>('');
  const [filterLoadType, setFilterLoadType] = useState<string>('');
  const [semester, setSemester] = useState<string>(term.semester);
  const [academicYear, setAcademicYear] = useState<string>(term.academicYear);
  const [showConflictsOnly, setShowConflictsOnly] = useState(false);

  useEffect(() => {
    setSemester(term.semester);
    setAcademicYear(term.academicYear);
  }, [term.semester, term.academicYear]);

  useEffect(() => {
    loadFacultyAndCourses();
  }, []);

  useEffect(() => {
    loadScheduleData();
  }, [semester, academicYear]);

  useEffect(() => {
    applyFilters();
  }, [
    searchQuery,
    filterFaculty,
    filterCourse,
    filterSection,
    filterRoom,
    filterLoadType,
    showConflictsOnly,
    allEvents,
  ]);

  const loadFacultyAndCourses = async () => {
    try {
      const [facultyData, coursesData] = await Promise.all([
        getFaculty(),
        getCourses(),
      ]);
      setFaculty(facultyData || []);
      setCourses(coursesData || []);
    } catch (err: any) {
      console.error('Failed to load faculty and courses:', err);
    }
  };

  const loadScheduleData = async () => {
    try {
      setLoading(true);
      const params: Record<string, string> = {};
      if (semester) params.semester = semester;
      if (academicYear) params.academicYear = academicYear;

      const [data, conflictData] = await Promise.all([
        getScheduleCalendar(params),
        semester && academicYear
          ? checkScheduleConflicts({ semester, academicYear }).catch(() => ({ conflicts: [] }))
          : Promise.resolve({ conflicts: [] }),
      ]);

      const conflictsList: Conflict[] = conflictData?.conflicts || [];
      setConflicts(conflictsList);

      const formattedEvents: ScheduleEvent[] = (data || []).map((item: any) => {
        const matchingConflicts = conflictsList.filter(
          (conflict: Conflict) =>
            conflict.assignment1Id === item.id || conflict.assignment2Id === item.id
        );
        const hasConflict = matchingConflicts.length > 0;
        const conflictDetails = matchingConflicts.map((c: Conflict) => {
          const isFirst = c.assignment1Id === item.id;
          const otherCourse = isFirst ? c.course2 : c.course1;
          const otherSection = isFirst ? c.section2 : c.section1;
          const otherTime = isFirst ? c.time2 : c.time1;
          const dayName = DAY_NAMES[c.day] || 'Unknown';
          return c.type === 'room'
            ? `Room ${c.room} conflict on ${dayName} (${otherTime}) with ${otherCourse}${otherSection ? ` (${otherSection})` : ''}`
            : `Faculty time conflict on ${dayName} (${otherTime}) with ${otherCourse}${otherSection ? ` (${otherSection})` : ''}`;
        });

        return {
          id: item.id,
          title: item.title || `${item.courseCode} (${item.section || 'No Section'}) - ${item.facultyName}`,
          start: item.start,
          end: item.end,
          backgroundColor: item.backgroundColor || getEventColor(item.type),
          borderColor: hasConflict ? '#d32f2f' : undefined,
          extendedProps: {
            facultyId: item.facultyId,
            facultyName: item.facultyName,
            courseId: item.courseId,
            courseCode: item.courseCode,
            courseName: item.courseName,
            type: item.type,
            room: item.room || 'TBA',
            sectionCode: item.section || item.extendedProps?.sectionCode || '',
            sectionId: item.sectionId,
            semester: item.semester,
            academicYear: item.academicYear,
            status: item.status,
            dayOfWeek: item.dayOfWeek,
            startTime: item.startTime,
            endTime: item.endTime,
            isNightSection: item.extendedProps?.isNightSection,
            enrolledStudents: item.extendedProps?.enrolledStudents,
            maxStudents: item.extendedProps?.maxStudents,
            classType: item.extendedProps?.classType,
            hasConflict,
            conflictDetails,
          },
        };
      });

      setAllEvents(formattedEvents);
      setEvents(formattedEvents);
      setError('');
    } catch (err: any) {
      console.error('Schedule load error:', err);
      setError(err.response?.data?.error || 'Failed to load schedule data');
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...allEvents];

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter((event) => {
        const props = event.extendedProps;
        return (
          props?.courseCode?.toLowerCase().includes(query) ||
          props?.courseName?.toLowerCase().includes(query) ||
          props?.facultyName?.toLowerCase().includes(query) ||
          props?.sectionCode?.toLowerCase().includes(query) ||
          props?.room?.toLowerCase().includes(query)
        );
      });
    }

    if (filterFaculty) {
      filtered = filtered.filter((event) => event.extendedProps?.facultyId === filterFaculty);
    }

    if (filterCourse) {
      filtered = filtered.filter((event) => event.extendedProps?.courseId === filterCourse);
    }

    if (filterSection) {
      filtered = filtered.filter((event) => event.extendedProps?.sectionCode === filterSection);
    }

    if (filterRoom) {
      filtered = filtered.filter((event) => event.extendedProps?.room === filterRoom);
    }

    if (filterLoadType) {
      filtered = filtered.filter((event) => event.extendedProps?.type === filterLoadType);
    }

    if (showConflictsOnly) {
      filtered = filtered.filter((event) => event.extendedProps?.hasConflict === true);
    }

    setEvents(filtered);
  };

  const clearFilters = () => {
    setSearchQuery('');
    setFilterFaculty('');
    setFilterCourse('');
    setFilterSection('');
    setFilterRoom('');
    setFilterLoadType('');
    setShowConflictsOnly(false);
  };

  const hasActiveFilters = Boolean(
    searchQuery ||
      filterFaculty ||
      filterCourse ||
      filterSection ||
      filterRoom ||
      filterLoadType ||
      showConflictsOnly
  );

  const handleEventClick = (clickInfo: EventClickArg) => {
    const matched = events.find((e) => e.id === clickInfo.event.id);
    if (matched) {
      setSelectedEventDetails(matched);
    }
  };

  const exportToCSV = () => {
    const headers = [
      'Day',
      'Start Time',
      'End Time',
      'Course Code',
      'Course Name',
      'Section',
      'Faculty',
      'Room',
      'Load Type',
      'Semester',
      'Academic Year',
    ];
    const rows = sortedTableEvents.map((event) => {
      const props = event.extendedProps;
      const dayIndex = props?.dayOfWeek ?? new Date(event.start).getDay();
      return [
        DAY_NAMES[dayIndex] || '',
        formatTime12h(props?.startTime) || new Date(event.start).toLocaleTimeString(),
        formatTime12h(props?.endTime) || new Date(event.end).toLocaleTimeString(),
        props?.courseCode || '',
        props?.courseName || '',
        props?.sectionCode || '',
        props?.facultyName || '',
        props?.room || 'TBA',
        props?.type || '',
        props?.semester || semester || '',
        props?.academicYear || academicYear || '',
      ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `master_schedule_${semester || 'all'}_${academicYear || 'all'}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const stats = useMemo(() => {
    const totalEvents = allEvents.length;
    const totalConflicts = conflicts.length;
    const uniqueFaculty = new Set(events.map((e) => e.extendedProps?.facultyId).filter(Boolean)).size;
    const uniqueSections = new Set(events.map((e) => e.extendedProps?.sectionCode).filter(Boolean)).size;
    const uniqueRooms = new Set(
      events.map((e) => e.extendedProps?.room).filter((r) => r && r !== 'TBA')
    ).size;

    return {
      totalEvents,
      totalConflicts,
      uniqueFaculty,
      uniqueSections,
      uniqueRooms,
    };
  }, [allEvents, events, conflicts]);

  const uniqueSections = useMemo(() => {
    return Array.from(
      new Set(allEvents.map((e) => e.extendedProps?.sectionCode).filter(Boolean))
    ).sort() as string[];
  }, [allEvents]);

  const uniqueRooms = useMemo(() => {
    return Array.from(
      new Set(allEvents.map((e) => e.extendedProps?.room).filter(Boolean))
    ).sort() as string[];
  }, [allEvents]);

  const sortedTableEvents = useMemo(() => {
    const dayOrder = (d?: number) => (d === 0 ? 7 : d ?? 8);
    return [...events].sort((a, b) => {
      const dayDiff = dayOrder(a.extendedProps?.dayOfWeek) - dayOrder(b.extendedProps?.dayOfWeek);
      if (dayDiff !== 0) return dayDiff;
      return String(a.extendedProps?.startTime || '').localeCompare(
        String(b.extendedProps?.startTime || '')
      );
    });
  }, [events]);

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={3} flexWrap="wrap" gap={2}>
        <Box>
          <Typography variant="h4" fontWeight="bold">
            Master Class Schedule
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Weekly timetable of approved and active classes across all faculty, sections, and rooms.
            {semester && academicYear ? ` Showing ${semester} Semester, AY ${academicYear}.` : ''}
          </Typography>
        </Box>
        <Box display="flex" gap={1.5} alignItems="center" flexWrap="wrap">
          <ToggleButtonGroup
            value={viewMode}
            exclusive
            size="small"
            onChange={(_, next) => {
              if (next) setViewMode(next);
            }}
          >
            <ToggleButton value="calendar">
              <CalendarIcon fontSize="small" sx={{ mr: 0.5 }} />
              Calendar
            </ToggleButton>
            <ToggleButton value="table">
              <TableIcon fontSize="small" sx={{ mr: 0.5 }} />
              Table
            </ToggleButton>
          </ToggleButtonGroup>
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={exportToCSV}
            disabled={events.length === 0}
          >
            Export CSV
          </Button>
        </Box>
      </Box>

      {/* Summary Stats */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={4} md={2}>
          <Card variant="outlined">
            <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography color="text.secondary" variant="caption">
                Showing Classes
              </Typography>
              <Typography variant="h5" fontWeight="bold">
                {events.length}
                <Typography component="span" variant="caption" color="text.secondary">
                  {' '}/ {stats.totalEvents}
                </Typography>
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <Card variant="outlined">
            <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography color="text.secondary" variant="caption">
                Faculty
              </Typography>
              <Typography variant="h5" fontWeight="bold">
                {stats.uniqueFaculty}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <Card variant="outlined">
            <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography color="text.secondary" variant="caption">
                Sections
              </Typography>
              <Typography variant="h5" fontWeight="bold">
                {stats.uniqueSections}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <Card variant="outlined">
            <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography color="text.secondary" variant="caption">
                Rooms Used
              </Typography>
              <Typography variant="h5" fontWeight="bold">
                {stats.uniqueRooms}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <Card variant="outlined">
            <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography color="text.secondary" variant="caption">
                Conflicts
              </Typography>
              <Typography
                variant="h5"
                fontWeight="bold"
                color={stats.totalConflicts > 0 ? 'error.main' : 'success.main'}
              >
                {stats.totalConflicts}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Always-Visible Filters */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gap={1}>
            <Box display="flex" alignItems="center" gap={1}>
              <FilterListIcon color="primary" />
              <Typography variant="h6">Filter Schedule</Typography>
            </Box>
            <Box display="flex" alignItems="center" gap={1}>
              <Button
                size="small"
                variant={showConflictsOnly ? 'contained' : 'outlined'}
                color={showConflictsOnly ? 'error' : 'inherit'}
                startIcon={<WarningIcon />}
                onClick={() => setShowConflictsOnly(!showConflictsOnly)}
              >
                {showConflictsOnly ? 'Conflicts Only' : `Conflicts (${conflicts.length})`}
              </Button>
              {hasActiveFilters && (
                <Button size="small" variant="outlined" startIcon={<ClearIcon />} onClick={clearFilters}>
                  Clear Filters
                </Button>
              )}
            </Box>
          </Box>

          <Grid container spacing={2}>
            <Grid item xs={12} md={4}>
              <TextField
                fullWidth
                size="small"
                placeholder="Search course, faculty, section, or room..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                }}
              />
            </Grid>
            <Grid item xs={6} sm={4} md={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Semester</InputLabel>
                <Select
                  value={semester}
                  label="Semester"
                  onChange={(e) => setSemester(e.target.value)}
                >
                  <MenuItem value="">All Semesters</MenuItem>
                  <MenuItem value="First">First Semester</MenuItem>
                  <MenuItem value="Second">Second Semester</MenuItem>
                  <MenuItem value="Summer">Summer</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6} sm={4} md={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Academic Year</InputLabel>
                <Select
                  value={academicYear}
                  label="Academic Year"
                  onChange={(e) => setAcademicYear(e.target.value)}
                >
                  <MenuItem value="">All Academic Years</MenuItem>
                  <MenuItem value="2024-2025">2024-2025</MenuItem>
                  <MenuItem value="2025-2026">2025-2026</MenuItem>
                  <MenuItem value="2026-2027">2026-2027</MenuItem>
                  <MenuItem value="2027-2028">2027-2028</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6} sm={4} md={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Load Type</InputLabel>
                <Select
                  value={filterLoadType}
                  label="Load Type"
                  onChange={(e) => setFilterLoadType(e.target.value)}
                >
                  <MenuItem value="">All Types</MenuItem>
                  <MenuItem value="Regular">Regular</MenuItem>
                  <MenuItem value="Extra">Extra</MenuItem>
                  <MenuItem value="Temporary">Temporary Substitution</MenuItem>
                  <MenuItem value="OJT">OJT</MenuItem>
                  <MenuItem value="Seminar">Seminar</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6} sm={4} md={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Section</InputLabel>
                <Select
                  value={filterSection}
                  label="Section"
                  onChange={(e) => setFilterSection(e.target.value)}
                >
                  <MenuItem value="">All Sections</MenuItem>
                  {uniqueSections.map((sec) => (
                    <MenuItem key={sec} value={sec}>
                      {sec}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4} md={4}>
              <FormControl fullWidth size="small">
                <InputLabel>Faculty</InputLabel>
                <Select
                  value={filterFaculty}
                  label="Faculty"
                  onChange={(e) => setFilterFaculty(e.target.value)}
                >
                  <MenuItem value="">All Faculty</MenuItem>
                  {faculty.map((f) => (
                    <MenuItem key={f.id} value={f.id}>
                      {f.fullName || `${f.firstName} ${f.lastName}`}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4} md={4}>
              <FormControl fullWidth size="small">
                <InputLabel>Course</InputLabel>
                <Select
                  value={filterCourse}
                  label="Course"
                  onChange={(e) => setFilterCourse(e.target.value)}
                >
                  <MenuItem value="">All Courses</MenuItem>
                  {courses.map((c) => (
                    <MenuItem key={c.id} value={c.id}>
                      {c.code} - {c.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4} md={4}>
              <FormControl fullWidth size="small">
                <InputLabel>Room</InputLabel>
                <Select
                  value={filterRoom}
                  label="Room"
                  onChange={(e) => setFilterRoom(e.target.value)}
                >
                  <MenuItem value="">All Rooms</MenuItem>
                  {uniqueRooms.map((room) => (
                    <MenuItem key={room} value={room}>
                      {room}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Conflicts Alert */}
      {conflicts.length > 0 && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => setShowConflictsOnly((prev) => !prev)}
            >
              {showConflictsOnly ? 'Show All' : 'Show Conflicts'}
            </Button>
          }
        >
          <Typography variant="body2">
            <strong>{conflicts.length} scheduling conflict(s) detected</strong> for this term.
          </Typography>
        </Alert>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Color Legend */}
      <Box display="flex" alignItems="center" gap={2} flexWrap="wrap" mb={2}>
        <Typography variant="body2" fontWeight="bold">
          Color Legend:
        </Typography>
        {[
          { label: 'Regular', color: '#1976d2' },
          { label: 'Extra', color: '#ff9800' },
          { label: 'Temporary Substitution', color: '#9c27b0' },
          { label: 'OJT/Practicum', color: '#4caf50' },
          { label: 'Seminar', color: '#00897b' },
        ].map((item) => (
          <Box key={item.label} display="flex" alignItems="center" gap={0.75}>
            <Box sx={{ width: 14, height: 14, borderRadius: 0.5, backgroundColor: item.color }} />
            <Typography variant="caption">{item.label}</Typography>
          </Box>
        ))}
        {conflicts.length > 0 && (
          <Box display="flex" alignItems="center" gap={0.75}>
            <Box sx={{ width: 14, height: 14, borderRadius: 0.5, border: '2px solid #d32f2f' }} />
            <Typography variant="caption" color="error">
              Conflict
            </Typography>
          </Box>
        )}
      </Box>

      {/* Main Content */}
      {loading ? (
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="300px">
          <CircularProgress />
        </Box>
      ) : events.length === 0 ? (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <Typography variant="h6" color="text.secondary" gutterBottom>
              No classes match the selected filters
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Try changing the Semester / Academic Year or clearing your filters.
            </Typography>
            {hasActiveFilters && (
              <Button variant="outlined" onClick={clearFilters}>
                Clear Filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : viewMode === 'calendar' ? (
        <Card>
          <CardContent>
            <FullCalendar
              plugins={[timeGridPlugin, interactionPlugin]}
              headerToolbar={{
                left: '',
                center: '',
                right: 'timeGridWeek,timeGridDay',
              }}
              initialView="timeGridWeek"
              allDaySlot={false}
              editable={false}
              selectable={false}
              events={events}
              eventClick={handleEventClick}
              slotMinTime="07:30:00"
              slotMaxTime="21:30:00"
              weekends={true}
              height="auto"
              dayHeaderFormat={{ weekday: 'long' }}
              slotLabelFormat={{
                hour: 'numeric',
                minute: '2-digit',
                hour12: true,
              }}
              eventContent={(eventInfo) => {
                const props = eventInfo.event.extendedProps;
                return (
                  <Tooltip
                    title={
                      <Box>
                        <Typography variant="subtitle2" fontWeight="bold">
                          {props?.courseCode} {props?.sectionCode ? `(${props.sectionCode})` : ''}
                        </Typography>
                        <Typography variant="body2">Faculty: {props?.facultyName}</Typography>
                        <Typography variant="body2">Room: {props?.room || 'TBA'}</Typography>
                        <Typography variant="body2">
                          Time: {formatTime12h(props?.startTime)} – {formatTime12h(props?.endTime)}
                        </Typography>
                        <Typography variant="body2">Type: {props?.type}</Typography>
                        {props?.hasConflict && (
                          <Typography variant="body2" color="error" fontWeight="bold">
                            ⚠️ CONFLICT DETECTED
                          </Typography>
                        )}
                      </Box>
                    }
                    arrow
                  >
                    <Box sx={{ p: 0.5, fontSize: '0.72rem', overflow: 'hidden', cursor: 'pointer' }}>
                      <Typography variant="caption" fontWeight="bold" display="block" noWrap>
                        {props?.courseCode} {props?.sectionCode ? `• ${props.sectionCode}` : ''}
                      </Typography>
                      <Typography variant="caption" display="block" noWrap>
                        {props?.facultyName}
                      </Typography>
                      <Typography variant="caption" display="block" noWrap sx={{ opacity: 0.9 }}>
                        {props?.room || 'TBA'}
                      </Typography>
                    </Box>
                  </Tooltip>
                );
              }}
            />
          </CardContent>
        </Card>
      ) : (
        <TableContainer component={Paper}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Day</TableCell>
                <TableCell>Time</TableCell>
                <TableCell>Course</TableCell>
                <TableCell>Section</TableCell>
                <TableCell>Faculty</TableCell>
                <TableCell>Room</TableCell>
                <TableCell>Load Type</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {sortedTableEvents.map((event) => {
                const props = event.extendedProps;
                const dayName = DAY_NAMES[props?.dayOfWeek ?? new Date(event.start).getDay()] || '';
                return (
                  <TableRow
                    key={event.id}
                    hover
                    sx={{ cursor: 'pointer' }}
                    onClick={() => setSelectedEventDetails(event)}
                  >
                    <TableCell>{dayName}</TableCell>
                    <TableCell>
                      {formatTime12h(props?.startTime)} – {formatTime12h(props?.endTime)}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight="medium">
                        {props?.courseCode}
                      </Typography>
                      {props?.courseName && (
                        <Typography variant="caption" color="text.secondary">
                          {props.courseName}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>{props?.sectionCode || '—'}</TableCell>
                    <TableCell>{props?.facultyName}</TableCell>
                    <TableCell>{props?.room || 'TBA'}</TableCell>
                    <TableCell>
                      <Chip
                        label={props?.type}
                        size="small"
                        sx={{
                          backgroundColor: getEventColor(props?.type || ''),
                          color: '#fff',
                        }}
                      />
                    </TableCell>
                    <TableCell>
                      {props?.hasConflict ? (
                        <Chip label="Conflict" color="error" size="small" />
                      ) : (
                        <Chip label={props?.status || 'Approved'} color="success" size="small" variant="outlined" />
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Class Details Dialog */}
      <Dialog
        open={Boolean(selectedEventDetails)}
        onClose={() => setSelectedEventDetails(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Class Schedule Details</DialogTitle>
        <DialogContent>
          {selectedEventDetails?.extendedProps && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pt: 1 }}>
              {selectedEventDetails.extendedProps.hasConflict && (
                <Alert severity="error">
                  {selectedEventDetails.extendedProps.conflictDetails &&
                  selectedEventDetails.extendedProps.conflictDetails.length > 0 ? (
                    selectedEventDetails.extendedProps.conflictDetails.map((detail, idx) => (
                      <Typography key={idx} variant="body2">
                        {detail}
                      </Typography>
                    ))
                  ) : (
                    'Scheduling conflict detected for this class slot.'
                  )}
                </Alert>
              )}
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Course
                </Typography>
                <Typography variant="subtitle1" fontWeight="bold">
                  {selectedEventDetails.extendedProps.courseCode}
                  {selectedEventDetails.extendedProps.courseName
                    ? ` — ${selectedEventDetails.extendedProps.courseName}`
                    : ''}
                </Typography>
              </Box>
              <Divider />
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">
                    Faculty
                  </Typography>
                  <Typography variant="body2" fontWeight="medium">
                    {selectedEventDetails.extendedProps.facultyName}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">
                    Section
                  </Typography>
                  <Typography variant="body2" fontWeight="medium">
                    {selectedEventDetails.extendedProps.sectionCode || 'N/A'}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">
                    Day & Time
                  </Typography>
                  <Typography variant="body2" fontWeight="medium">
                    {DAY_NAMES[selectedEventDetails.extendedProps.dayOfWeek ?? 1]},{' '}
                    {formatTime12h(selectedEventDetails.extendedProps.startTime)} –{' '}
                    {formatTime12h(selectedEventDetails.extendedProps.endTime)}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">
                    Room
                  </Typography>
                  <Typography variant="body2" fontWeight="medium">
                    {selectedEventDetails.extendedProps.room || 'TBA'}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">
                    Term
                  </Typography>
                  <Typography variant="body2">
                    {selectedEventDetails.extendedProps.semester || semester} Semester, AY{' '}
                    {selectedEventDetails.extendedProps.academicYear || academicYear}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">
                    Load Type
                  </Typography>
                  <Box mt={0.25}>
                    <Chip
                      label={selectedEventDetails.extendedProps.type}
                      size="small"
                      sx={{
                        backgroundColor: getEventColor(selectedEventDetails.extendedProps.type),
                        color: '#fff',
                      }}
                    />
                  </Box>
                </Grid>
              </Grid>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelectedEventDetails(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Schedule;
