import React, { useState, useEffect, useMemo } from 'react';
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
  Paper,
  IconButton,
  Alert,
  CircularProgress,
  InputAdornment,
  Tabs,
  Tab,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Book as BookIcon,
  Schedule as ScheduleIcon,
  Group as GroupIcon,
  Search as SearchIcon,
  NightlightRound as NightIcon,
} from '@mui/icons-material';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { useAppSelector } from '../hooks/redux';
import { courseService, type DiplomaProgramCatalogItem } from '../services/courseService';

import { useTerm } from '../context/TermContext';

interface Course {
  id: string;
  code: string;
  name: string;
  credits: number;
  contactHours: number;
  program: string;
  department: string;
  semester: string;
  academicYear: string;
  requiresNightSection: boolean;
  maxStudents: number;
  enrolledStudents: number;
  isActive: boolean;
}

interface CourseFormData {
  code: string;
  name: string;
  credits: number;
  contactHours: number;
  program: string;
  department: string;
  semester: string;
  academicYear: string;
  requiresNightSection: boolean;
  maxStudents: number;
  enrolledStudents: number;
}

const Courses: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const { term } = useTerm();
  const [filteredCourses, setFilteredCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTab, setSelectedTab] = useState(0);
  const [selectedProgram, setSelectedProgram] = useState('All');
  const [filterDepartment, setFilterDepartment] = useState('All');
  const [filterSemester, setFilterSemester] = useState(term.semester);
  const [filterAcademicYear, setFilterAcademicYear] = useState('All');

  useEffect(() => {
    setFilterSemester(term.semester);
  }, [term.semester]);
  const [programCatalog, setProgramCatalog] = useState<DiplomaProgramCatalogItem[]>([]);
  const currentUser = useAppSelector((state) => state.auth.user);
  
  const { control, handleSubmit, reset, setValue, getValues, formState: { errors } } = useForm<CourseFormData>();
  const watchedProgram = useWatch({ control, name: 'program' });

  const semesters = ['First', 'Second', 'Summer'];
  const academicYears = ['2024-2025', '2025-2026', '2026-2027', '2027-2028'];

  useEffect(() => {
    fetchCatalog();
    fetchCourses();
  }, []);

  useEffect(() => {
    filterCourses();
  }, [courses, searchTerm, selectedProgram, filterDepartment, filterSemester, filterAcademicYear, selectedTab]);

  useEffect(() => {
    if (!watchedProgram) {
      return;
    }

    const availableDepartments = getDepartmentsForProgram(watchedProgram);
    const currentDepartment = getValues('department');

    if (availableDepartments.length > 0 && !availableDepartments.includes(currentDepartment)) {
      setValue('department', availableDepartments[0], { shouldValidate: true });
    }
  }, [watchedProgram, getValues, setValue]);

  const getUniqueDepartments = (catalog: DiplomaProgramCatalogItem[]) =>
    Array.from(new Set(catalog.map(item => item.department)));

  const normalizeProgramName = (value?: string | null) =>
    (value || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\btechnology\b/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  const scopedProgramCatalog = useMemo(() => {
    const managedPrograms = currentUser?.managedPrograms || [];
    const managedDepartments = currentUser?.managedDepartments || [];

    if (
      currentUser?.role !== 'Chair' ||
      (managedPrograms.length === 0 && managedDepartments.length === 0)
    ) {
      return programCatalog;
    }

    const normalizedManagedPrograms = managedPrograms.map(normalizeProgramName);
    return programCatalog.filter((item) => {
      const normalizedProgram = normalizeProgramName(item.program);
      return (
        normalizedManagedPrograms.includes(normalizedProgram) ||
        managedDepartments.includes(item.department)
      );
    });
  }, [currentUser, programCatalog]);

  const getDepartmentsForProgram = (program: string) => {
    const catalog = scopedProgramCatalog;
    if (!program || program === 'All') {
      return getUniqueDepartments(catalog);
    }

    return catalog
      .filter(item => item.program === program)
      .map(item => item.department);
  };

  const getProgramOptions = () =>
    scopedProgramCatalog.length > 0
      ? Array.from(new Set(scopedProgramCatalog.map(item => item.program)))
      : [];

  const fetchCatalog = async () => {
    try {
      const data = await courseService.getDiplomaProgramCatalog();
      setProgramCatalog(data.catalog);
    } catch (err) {
      console.error('Failed to fetch diploma program catalog:', err);
      setProgramCatalog([]);
    }
  };

  const fetchCourses = async () => {
    try {
      setLoading(true);
      const data = await courseService.getAllCourses();
      setCourses(data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch courses');
    } finally {
      setLoading(false);
    }
  };

  const filterCourses = () => {
    let filtered = courses;

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(
        (course) =>
          course.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
          course.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          course.program.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (selectedProgram !== 'All') {
      filtered = filtered.filter((course) => course.program === selectedProgram);
    }

    // Filter by department
    if (filterDepartment !== 'All') {
      filtered = filtered.filter((course) => course.department === filterDepartment);
    }

    // Filter by semester
    if (filterSemester !== 'All') {
      filtered = filtered.filter((course) => course.semester === filterSemester);
    }

    // Filter by academic year
    if (filterAcademicYear !== 'All') {
      filtered = filtered.filter((course) => course.academicYear === filterAcademicYear);
    }

    // Filter by tab
    switch (selectedTab) {
      case 1: // Night Classes
        filtered = filtered.filter((course) => course.requiresNightSection);
        break;
      case 2: // High Enrollment
        filtered = filtered.filter((course) => course.enrolledStudents >= course.maxStudents * 0.8);
        break;
      default:
        break;
    }

    setFilteredCourses(filtered);
  };

  const handleOpenDialog = (course?: Course) => {
    const defaultProgram = getProgramOptions()[0] || 'Diploma in Computer Engineering Technology';
    const defaultDepartment = getDepartmentsForProgram(defaultProgram)[0] || 'Department Of Computer And Electronics Engineering Technology';

    if (course) {
      setEditingCourse(course);
      reset({
        code: course.code,
        name: course.name,
        credits: course.credits,
        contactHours: course.contactHours,
        program: course.program,
        department: course.department,
        semester: course.semester,
        academicYear: course.academicYear,
        requiresNightSection: course.requiresNightSection,
        maxStudents: course.maxStudents,
        enrolledStudents: course.enrolledStudents,
      });
    } else {
      setEditingCourse(null);
      reset({
        code: '',
        name: '',
        credits: 3,
        contactHours: 3,
        program: defaultProgram,
        department: defaultDepartment,
        semester: 'First',
        academicYear: '2024-2025',
        requiresNightSection: false,
        maxStudents: 40,
        enrolledStudents: 0,
      });
    }
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingCourse(null);
    reset();
  };

  const onSubmit = async (data: CourseFormData) => {
    try {
      if (editingCourse) {
        await courseService.updateCourse(editingCourse.id, data);
      } else {
        await courseService.createCourse(data);
      }
      await fetchCourses();
      handleCloseDialog();
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to save course');
    }
  };

  const getEnrollmentStatus = (enrolled: number, max: number) => {
    const percentage = (enrolled / max) * 100;
    if (percentage >= 100) return { label: 'Full', color: 'error' };
    if (percentage >= 80) return { label: 'High', color: 'warning' };
    if (percentage >= 50) return { label: 'Medium', color: 'info' };
    return { label: 'Low', color: 'success' };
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
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" gutterBottom>
          Course Management
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
        >
          Add Course
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Course Statistics Cards */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center">
                <BookIcon color="primary" sx={{ mr: 2 }} />
                <Box>
                  <Typography variant="h6">{courses.length}</Typography>
                  <Typography variant="body2" color="textSecondary">
                    Total Courses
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
                <NightIcon color="info" sx={{ mr: 2 }} />
                <Box>
                  <Typography variant="h6">
                    {courses.filter(c => c.requiresNightSection).length}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Night Classes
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
                <GroupIcon color="success" sx={{ mr: 2 }} />
                <Box>
                  <Typography variant="h6">
                    {courses.reduce((sum, c) => sum + c.enrolledStudents, 0)}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Total Enrolled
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
                <ScheduleIcon color="warning" sx={{ mr: 2 }} />
                <Box>
                  <Typography variant="h6">
                    {courses.filter(c => (c.enrolledStudents / c.maxStudents) >= 0.8).length}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    High Enrollment
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Filters and Search */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} md={3}>
              <TextField
                fullWidth
                placeholder="Search courses..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon />
                    </InputAdornment>
                  ),
                }}
              />
            </Grid>
            <Grid item xs={12} md={3}>
              <TextField
                fullWidth
                select
                label="Diploma Program"
                value={selectedProgram}
                onChange={(e) => {
                  setSelectedProgram(e.target.value);
                  setFilterDepartment('All');
                }}
              >
                <MenuItem value="All">All Diploma Programs</MenuItem>
                {getProgramOptions().map((program) => (
                  <MenuItem key={program} value={program}>
                    {program}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} md={2}>
              <TextField
                fullWidth
                select
                label="Department"
                value={filterDepartment}
                onChange={(e) => setFilterDepartment(e.target.value)}
              >
                <MenuItem value="All">All Departments</MenuItem>
                {getDepartmentsForProgram(selectedProgram).map((dept) => (
                  <MenuItem key={dept} value={dept}>
                    {dept}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} md={2}>
              <TextField
                fullWidth
                select
                label="Semester"
                value={filterSemester}
                onChange={(e) => setFilterSemester(e.target.value)}
              >
                <MenuItem value="All">All Semesters</MenuItem>
                {semesters.map((sem) => (
                  <MenuItem key={sem} value={sem}>
                    {sem} Semester
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} md={2}>
              <TextField
                fullWidth
                select
                label="Academic Year"
                value={filterAcademicYear}
                onChange={(e) => setFilterAcademicYear(e.target.value)}
              >
                <MenuItem value="All">All Academic Years</MenuItem>
                {academicYears.map((year) => (
                  <MenuItem key={year} value={year}>
                    {year}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
          </Grid>
          
          <Box sx={{ mt: 2 }}>
            <Tabs value={selectedTab} onChange={(_, newValue) => setSelectedTab(newValue)}>
              <Tab label="All Courses" />
              <Tab label="Night Classes" />
              <Tab label="High Enrollment" />
            </Tabs>
          </Box>
        </CardContent>
      </Card>

      {/* Courses Table */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Course Code</TableCell>
              <TableCell>Course Name</TableCell>
              <TableCell>Program</TableCell>
              <TableCell>Credits</TableCell>
              <TableCell>Contact Hours</TableCell>
              <TableCell>Enrollment</TableCell>
              <TableCell>Features</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="center">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredCourses.map((course) => {
              const enrollmentStatus = getEnrollmentStatus(
                course.enrolledStudents,
                course.maxStudents
              );
              
              return (
                <TableRow key={course.id}>
                  <TableCell>
                    <Typography variant="body2" fontWeight="medium">
                      {course.code}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      {course.name}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      {course.department}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      {course.program}
                    </Typography>
                  </TableCell>
                  <TableCell>{course.credits}</TableCell>
                  <TableCell>{course.contactHours}</TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      {course.enrolledStudents}/{course.maxStudents}
                    </Typography>
                    <Chip
                      label={enrollmentStatus.label}
                      color={enrollmentStatus.color as any}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    {course.requiresNightSection && (
                      <Chip
                        label="Night Section"
                        color="info"
                        size="small"
                        icon={<NightIcon />}
                      />
                    )}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={course.isActive ? 'Active' : 'Inactive'}
                      color={course.isActive ? 'success' : 'default'}
                      size="small"
                    />
                  </TableCell>
                  <TableCell align="center">
                    <IconButton
                      size="small"
                      onClick={() => handleOpenDialog(course)}
                    >
                      <EditIcon />
                    </IconButton>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Add/Edit Course Dialog */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="md" fullWidth>
        <DialogTitle>
          {editingCourse ? 'Edit Course' : 'Add New Course'}
        </DialogTitle>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogContent>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Controller
                  name="code"
                  control={control}
                  rules={{ required: 'Course code is required' }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Course Code"
                      error={!!errors.code}
                      helperText={errors.code?.message}
                      margin="normal"
                    />
                  )}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <Controller
                  name="credits"
                  control={control}
                  rules={{ 
                    required: 'Credits is required',
                    min: { value: 1, message: 'Credits must be at least 1' },
                    max: { value: 6, message: 'Credits cannot exceed 6' }
                  }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Credits"
                      type="number"
                      error={!!errors.credits}
                      helperText={errors.credits?.message}
                      margin="normal"
                    />
                  )}
                />
              </Grid>
              
              <Grid item xs={12}>
                <Controller
                  name="name"
                  control={control}
                  rules={{ required: 'Course name is required' }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Course Name"
                      error={!!errors.name}
                      helperText={errors.name?.message}
                      margin="normal"
                    />
                  )}
                />
              </Grid>
              
              <Grid item xs={12}>
                <Controller
                  name="program"
                  control={control}
                  rules={{ required: 'Program is required' }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      select
                      label="Diploma Program"
                      error={!!errors.program}
                      helperText={errors.program?.message}
                      margin="normal"
                    >
                      {getProgramOptions().map((program) => (
                        <MenuItem key={program} value={program}>
                          {program}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <Controller
                  name="department"
                  control={control}
                  rules={{ required: 'Department is required' }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      select
                      label="Department"
                      error={!!errors.department}
                      helperText={errors.department?.message}
                      margin="normal"
                    >
                      {getDepartmentsForProgram(watchedProgram || getProgramOptions()[0] || '').map((dept) => (
                        <MenuItem key={dept} value={dept}>
                          {dept}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <Controller
                  name="contactHours"
                  control={control}
                  rules={{ 
                    required: 'Contact hours is required',
                    min: { value: 1, message: 'Contact hours must be at least 1' }
                  }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Contact Hours"
                      type="number"
                      error={!!errors.contactHours}
                      helperText={errors.contactHours?.message}
                      margin="normal"
                    />
                  )}
                />
              </Grid>
              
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
                      margin="normal"
                    >
                      {semesters.map((sem) => (
                        <MenuItem key={sem} value={sem}>
                          {sem}
                        </MenuItem>
                      ))}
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
                      margin="normal"
                    >
                      {academicYears.map((year) => (
                        <MenuItem key={year} value={year}>
                          {year}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <Controller
                  name="maxStudents"
                  control={control}
                  rules={{ 
                    required: 'Max students is required',
                    min: { value: 1, message: 'Max students must be at least 1' }
                  }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Max Students"
                      type="number"
                      error={!!errors.maxStudents}
                      helperText={errors.maxStudents?.message}
                      margin="normal"
                    />
                  )}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseDialog}>Cancel</Button>
            <Button type="submit" variant="contained">
              {editingCourse ? 'Update' : 'Add'} Course
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};

export default Courses;