import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Paper,
  Chip,
  Alert,
  CircularProgress,
  Tab,
  Tabs,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Divider,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import {
  GetApp as DownloadIcon,
  Assessment as AssessmentIcon,
  People as PeopleIcon,
  School as SchoolIcon,
  Schedule as ScheduleIcon,
  Warning as WarningIcon,
  CheckCircle as CheckIcon,
  Error as ErrorIcon,
  NightlightRound as NightIcon,
} from '@mui/icons-material';
import {
  getLoadDistributionReport,
  getComplianceReport,
  getAssignments,
} from '../services/api';
import { useTerm } from '../context/TermContext';
import * as XLSX from 'xlsx';

interface FacultySubjectDetail {
  courseCode: string;
  courseName: string;
  section: string;
  day: string;
  time: string;
  room: string;
  loadType: string;
  hours: number;
}

interface LoadDistribution {
  facultyId: string;
  name: string;
  type: string;
  department: string;
  regularLoad: number;
  extraLoad: number;
  temporaryLoad: number;
  totalLoad: number;
  sections?: number;
  assignments: number;
  subjects?: FacultySubjectDetail[];
}

type LoadSortField =
  | 'name'
  | 'type'
  | 'department'
  | 'regularLoad'
  | 'extraLoad'
  | 'temporaryLoad'
  | 'totalLoad'
  | 'sections'
  | 'status';

interface ComplianceReport {
  violations: Array<{
    type: string;
    faculty?: string;
    section?: string;
    course?: string;
    day?: string;
    reason: string;
  }>;
  nightClassCoverage: {
    total: number;
    covered: number;
    percentage: number;
    uncovered: Array<{
      id: string;
      code: string;
      name: string;
    }>;
  };
}

interface SectionReportData {
  subjectCode: string;
  description: string;
  lecHours: number;
  labHours: number;
  totalHours: number;
  units: number;
  section: string;
  roomNo: string;
  day: string;
  startTime: string;
  endTime: string;
  faculty: string;
}

const Reports: React.FC = () => {
  const { term } = useTerm();
  const [selectedTab, setSelectedTab] = useState(0);
  const [loadDistribution, setLoadDistribution] = useState<LoadDistribution[]>([]);
  const [loadFilters, setLoadFilters] = useState({
    semester: term.semester,
    academicYear: term.academicYear,
  });
  const [loadSortBy, setLoadSortBy] = useState<LoadSortField>('name');
  const [loadSortOrder, setLoadSortOrder] = useState<'asc' | 'desc'>('asc');

  const handleLoadSort = (field: LoadSortField) => {
    if (loadSortBy === field) {
      setLoadSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setLoadSortBy(field);
      setLoadSortOrder('asc');
    }
  };
  const [complianceReport, setComplianceReport] = useState<ComplianceReport | null>(null);
  const [complianceFilters, setComplianceFilters] = useState({
    semester: term.semester,
    academicYear: term.academicYear,
    violationType: 'All',
  });
  const [sectionReportData, setSectionReportData] = useState<SectionReportData[]>([]);
  const [sectionFilters, setSectionFilters] = useState({
    semester: term.semester,
    academicYear: term.academicYear,
    sectionCode: '',
  });
  const [availableSectionCodes, setAvailableSectionCodes] = useState<string[]>([]);

  useEffect(() => {
    setLoadFilters({ semester: term.semester, academicYear: term.academicYear });
    setComplianceFilters((prev) => ({
      ...prev,
      semester: term.semester,
      academicYear: term.academicYear,
    }));
    setSectionFilters((prev) => ({
      ...prev,
      semester: term.semester,
      academicYear: term.academicYear,
    }));
  }, [term.semester, term.academicYear]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [selectedDetails] = useState<any>(null);
  const [selectedFacultySubjects, setSelectedFacultySubjects] = useState<LoadDistribution | null>(null);

  useEffect(() => {
    if (selectedTab === 0) {
      fetchLoadDistribution();
    } else if (selectedTab === 1) {
      fetchComplianceReport();
    } else if (selectedTab === 2) {
      fetchSectionReport();
    }
  }, [selectedTab]);

  useEffect(() => {
    if (selectedTab === 0) {
      fetchLoadDistribution();
    }
  }, [loadFilters]);

  useEffect(() => {
    if (selectedTab === 1) {
      fetchComplianceReport();
    }
  }, [complianceFilters.semester, complianceFilters.academicYear]);

  useEffect(() => {
    if (selectedTab === 2) {
      fetchSectionReport();
    }
  }, [sectionFilters]);

  const fetchLoadDistribution = async () => {
    try {
      setLoading(true);
      const data = await getLoadDistributionReport({
        semester: loadFilters.semester || undefined,
        academicYear: loadFilters.academicYear || undefined,
      });
      setLoadDistribution(data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch load distribution');
    } finally {
      setLoading(false);
    }
  };

  const fetchComplianceReport = async () => {
    try {
      setLoading(true);
      const data = await getComplianceReport({
        semester: complianceFilters.semester || undefined,
        academicYear: complianceFilters.academicYear || undefined,
      });
      setComplianceReport(data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch compliance report');
    } finally {
      setLoading(false);
    }
  };

  const fetchSectionReport = async () => {
    try {
      setLoading(true);
      const assignments = await getAssignments({
        semester: sectionFilters.semester,
        academicYear: sectionFilters.academicYear,
      });

      const activeAssignments = (assignments || []).filter(
        (a: any) => a.status === 'Approved' || a.status === 'Active'
      );

      const codes = Array.from(
        new Set(
          activeAssignments
            .map((a: any) => a.section || a.sectionEntity?.sectionCode || '')
            .filter(Boolean)
        )
      ).sort() as string[];
      setAvailableSectionCodes(codes);

      const filteredAssignments = sectionFilters.sectionCode
        ? activeAssignments.filter(
            (a: any) =>
              (a.section || a.sectionEntity?.sectionCode || '').trim().toUpperCase() ===
              sectionFilters.sectionCode.trim().toUpperCase()
          )
        : activeAssignments;

      const reportRows: SectionReportData[] = filteredAssignments.map((a: any) => {
        const courseLec = Number(a.course?.lectureHours ?? 0);
        const courseLab = Number(a.course?.laboratoryHours ?? 0);
        const assignLec = Number(a.lectureHours ?? 0);
        const assignLab = Number(a.laboratoryHours ?? 0);
        const lecHours = courseLec > 0 || courseLab > 0 ? courseLec : assignLec;
        const labHours = courseLec > 0 || courseLab > 0 ? courseLab : assignLab;
        const totalHours =
          lecHours + labHours > 0
            ? lecHours + labHours
            : Number(a.course?.contactHours ?? a.contactHours ?? 0);

        return {
          subjectCode: a.course?.code || '',
          description: a.course?.name || '',
          lecHours,
          labHours,
          totalHours,
          units: Number(a.course?.credits ?? a.creditHours ?? 0),
          section: a.section || a.sectionEntity?.sectionCode || '',
          roomNo: a.room || a.sectionEntity?.room || 'TBA',
          day: a.timeSlot?.dayOfWeek !== undefined ? getDayName(a.timeSlot.dayOfWeek) : '',
          startTime: a.timeSlot?.startTime || '',
          endTime: a.timeSlot?.endTime || '',
          faculty: a.faculty
            ? `${a.faculty.firstName} ${a.faculty.lastName}`
            : String(a.notes || '').toLowerCase().includes('servicing')
            ? 'Servicing Subject'
            : 'Unassigned',
        };
      });

      setSectionReportData(reportRows);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch section report');
    } finally {
      setLoading(false);
    }
  };

  const getDayName = (dayOfWeek: number) => {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return days[dayOfWeek] || '';
  };

  const handleExportMonitoringSheet = () => {
    try {
      const wb = XLSX.utils.book_new();
      const wsData = [
        [
          'Faculty Name',
          'Type',
          'Department',
          'Regular Load (hrs)',
          'Extra Load (hrs)',
          'Temporary Substitution (hrs)',
          'Total Load (hrs)',
          'Max Load (hrs)',
          'Sections',
          'Subjects',
          'Status',
        ],
        ...loadDistribution.map((f) => {
          const maxLoad = getMaxLoadForType(f.type);
          const status = getLoadStatus(f.totalLoad, maxLoad).label;
          const subjectSummary = (f.subjects || [])
            .map((s) => `${s.courseCode} (${s.section})`)
            .filter((val, idx, arr) => arr.indexOf(val) === idx)
            .join('; ');
          return [
            f.name,
            f.type,
            f.department,
            f.regularLoad,
            f.extraLoad,
            f.temporaryLoad ?? 0,
            f.totalLoad,
            maxLoad,
            f.sections ?? f.assignments,
            subjectSummary,
            status,
          ];
        }),
      ];

      const ws = XLSX.utils.aoa_to_sheet(wsData);
      ws['!cols'] = [
        { wch: 24 },
        { wch: 18 },
        { wch: 36 },
        { wch: 16 },
        { wch: 16 },
        { wch: 24 },
        { wch: 16 },
        { wch: 14 },
        { wch: 10 },
        { wch: 40 },
        { wch: 14 },
      ];

      XLSX.utils.book_append_sheet(wb, ws, 'Load Distribution');
      const semLabel = loadFilters.semester || 'All';
      const ayLabel = loadFilters.academicYear || 'All';
      XLSX.writeFile(wb, `Monitoring_Sheet_${semLabel}_${ayLabel}.xlsx`);
    } catch (err: any) {
      setError('Failed to export monitoring sheet');
    }
  };

  const handleExportSectionReport = () => {
    try {
      // Create workbook and worksheet
      const wb = XLSX.utils.book_new();
      
      // Convert data to Excel format
      const ws_data = [
        ['Subject Code', 'Description', 'Lec Hours', 'Lab Hours', 'Total Hours', 'Units', 'Section', 'Room No.', 'Day', 'Start Time', 'End Time', 'Faculty'],
        ...sectionReportData.map(row => [
          row.subjectCode,
          row.description,
          row.lecHours,
          row.labHours,
          row.totalHours,
          row.units,
          row.section,
          row.roomNo,
          row.day,
          row.startTime,
          row.endTime,
          row.faculty
        ])
      ];
      
      const ws = XLSX.utils.aoa_to_sheet(ws_data);
      
      // Set column widths
      ws['!cols'] = [
        { wch: 12 }, // Subject Code
        { wch: 30 }, // Description
        { wch: 10 }, // Lec Hours
        { wch: 10 }, // Lab Hours
        { wch: 12 }, // Total Hours
        { wch: 8 },  // Units
        { wch: 12 }, // Section
        { wch: 10 }, // Room No.
        { wch: 12 }, // Day
        { wch: 12 }, // Start Time
        { wch: 12 }, // End Time
        { wch: 20 }  // Faculty
      ];
      
      XLSX.utils.book_append_sheet(wb, ws, 'Section Report');
      
      // Generate filename with current date
      const today = new Date();
      const filename = `Section_Report_${today.getFullYear()}-${(today.getMonth() + 1).toString().padStart(2, '0')}-${today.getDate().toString().padStart(2, '0')}.xlsx`;
      
      XLSX.writeFile(wb, filename);
    } catch (err) {
      setError('Failed to export section report');
    }
  };

  const getTypeColor = (type: string) => {
    const colors = {
      Regular: 'primary',
      PartTime: 'secondary',
      FullTimePartTime: 'info',
      Temporary: 'warning',
      Designee: 'info',
      AdminFaculty: 'warning',
    };
    return colors[type as keyof typeof colors] || 'default';
  };

  const getLoadStatus = (totalLoad: number, maxLoad: number) => {
    const percentage = (totalLoad / maxLoad) * 100;
    if (percentage >= 100) return { label: 'Full Load', color: 'error' };
    if (percentage >= 80) return { label: 'High Load', color: 'warning' };
    if (percentage >= 50) return { label: 'Medium Load', color: 'info' };
    return { label: 'Low Load', color: 'success' };
  };

  const getMaxLoadForType = (type: string) => {
    const limits = {
      Regular: 30, // 21 regular + 9 extra
      PartTime: 12, // 12 regular + 0 extra
      FullTimePartTime: 24, // 24 regular + 0 extra
      Temporary: 30, // 21 regular + 9 extra
      Designee: 15, // 9 regular + 6 extra
      AdminFaculty: 15, // 0 regular + 15 extra (part-time hours)
    };
    return limits[type as keyof typeof limits] || 0;
  };

  const renderSectionReport = () => {
    const uniqueSubjectEntries = Array.from(
      new Map(
        sectionReportData.map((row) => [
          `${row.section.trim().toUpperCase()}::${row.subjectCode.trim().toUpperCase()}`,
          row,
        ])
      ).values()
    );
    const totalLecHours = uniqueSubjectEntries.reduce((sum, r) => sum + Number(r.lecHours || 0), 0);
    const totalLabHours = uniqueSubjectEntries.reduce((sum, r) => sum + Number(r.labHours || 0), 0);
    const totalCombinedHours = uniqueSubjectEntries.reduce((sum, r) => sum + Number(r.totalHours || 0), 0);
    const totalUnits = uniqueSubjectEntries.reduce((sum, r) => sum + Number(r.units || 0), 0);

    return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5">
          Section Report
        </Typography>
        <Button
          variant="outlined"
          startIcon={<DownloadIcon />}
          onClick={handleExportSectionReport}
          disabled={sectionReportData.length === 0}
        >
          Export to Excel
        </Button>
      </Box>

      {/* Filters */}
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 3 }}>
        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel>Semester</InputLabel>
          <Select
            value={sectionFilters.semester}
            label="Semester"
            onChange={(e) => setSectionFilters({ ...sectionFilters, semester: e.target.value })}
          >
            <MenuItem value="First">First Semester</MenuItem>
            <MenuItem value="Second">Second Semester</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel>Academic Year</InputLabel>
          <Select
            value={sectionFilters.academicYear}
            label="Academic Year"
            onChange={(e) => setSectionFilters({ ...sectionFilters, academicYear: e.target.value })}
          >
            <MenuItem value="2024-2025">2024-2025</MenuItem>
            <MenuItem value="2025-2026">2025-2026</MenuItem>
            <MenuItem value="2026-2027">2026-2027</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel>Section</InputLabel>
          <Select
            value={sectionFilters.sectionCode}
            label="Section"
            onChange={(e) => setSectionFilters({ ...sectionFilters, sectionCode: e.target.value })}
          >
            <MenuItem value="">All Sections</MenuItem>
            {availableSectionCodes.map(code => (
              <MenuItem key={code} value={code}>{code}</MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      {/* Summary Cards */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center">
                <SchoolIcon color="primary" sx={{ mr: 2 }} />
                <Box>
                  <Typography variant="h6">{sectionReportData.length}</Typography>
                  <Typography variant="body2" color="textSecondary">
                    Total Sections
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
                <PeopleIcon color="success" sx={{ mr: 2 }} />
                <Box>
                  <Typography variant="h6">
                    {sectionReportData.filter(s => s.faculty !== 'Unassigned').length}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Assigned Sections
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
                    {sectionReportData.filter(s => s.faculty === 'Unassigned').length}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Unassigned Sections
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
                <ScheduleIcon color="info" sx={{ mr: 2 }} />
                <Box>
                  <Typography variant="h6">
                    {totalCombinedHours}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Total Hours
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Section Report Table */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Subject Code</TableCell>
              <TableCell>Description</TableCell>
              <TableCell align="center">Lec Hours</TableCell>
              <TableCell align="center">Lab Hours</TableCell>
              <TableCell align="center">Total Hours</TableCell>
              <TableCell align="center">Units</TableCell>
              <TableCell>Section</TableCell>
              <TableCell>Room No.</TableCell>
              <TableCell>Day</TableCell>
              <TableCell>Start Time</TableCell>
              <TableCell>End Time</TableCell>
              <TableCell>Faculty</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {sectionReportData.map((row, index) => (
              <TableRow key={index}>
                <TableCell>{row.subjectCode}</TableCell>
                <TableCell>{row.description}</TableCell>
                <TableCell align="center">{row.lecHours}</TableCell>
                <TableCell align="center">{row.labHours}</TableCell>
                <TableCell align="center">{row.totalHours}</TableCell>
                <TableCell align="center">{row.units}</TableCell>
                <TableCell>{row.section}</TableCell>
                <TableCell>{row.roomNo}</TableCell>
                <TableCell>{row.day}</TableCell>
                <TableCell>{row.startTime}</TableCell>
                <TableCell>{row.endTime}</TableCell>
                <TableCell>
                  <Chip
                    label={row.faculty}
                    color={row.faculty === 'Unassigned' ? 'error' : 'success'}
                    size="small"
                  />
                </TableCell>
              </TableRow>
            ))}
            {sectionReportData.length > 0 && (
              <TableRow sx={{ bgcolor: '#F8FAFC' }}>
                <TableCell colSpan={2}>
                  <Typography variant="subtitle2" fontWeight={700}>
                    {sectionFilters.sectionCode
                      ? `Total (${sectionFilters.sectionCode})`
                      : 'Total'}
                  </Typography>
                </TableCell>
                <TableCell align="center">
                  <Typography variant="subtitle2" fontWeight={700}>
                    {totalLecHours}
                  </Typography>
                </TableCell>
                <TableCell align="center">
                  <Typography variant="subtitle2" fontWeight={700}>
                    {totalLabHours}
                  </Typography>
                </TableCell>
                <TableCell align="center">
                  <Typography variant="subtitle2" fontWeight={700}>
                    {totalCombinedHours}
                  </Typography>
                </TableCell>
                <TableCell align="center">
                  <Typography variant="subtitle2" fontWeight={700}>
                    {totalUnits}
                  </Typography>
                </TableCell>
                <TableCell colSpan={6}>
                  <Typography variant="caption" color="text.secondary">
                    {uniqueSubjectEntries.length} unique subject(s)
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
    );
  };

  const renderLoadDistributionReport = () => (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3} flexWrap="wrap" gap={2}>
        <Typography variant="h5">
          Faculty Load Distribution Report
        </Typography>
        <Box display="flex" gap={2} flexWrap="wrap" alignItems="center">
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>Semester</InputLabel>
            <Select
              value={loadFilters.semester}
              label="Semester"
              onChange={(e) => setLoadFilters({ ...loadFilters, semester: e.target.value })}
            >
              <MenuItem value="">All Semesters</MenuItem>
              <MenuItem value="First">First Semester</MenuItem>
              <MenuItem value="Second">Second Semester</MenuItem>
              <MenuItem value="Summer">Summer</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Academic Year</InputLabel>
            <Select
              value={loadFilters.academicYear}
              label="Academic Year"
              onChange={(e) => setLoadFilters({ ...loadFilters, academicYear: e.target.value })}
            >
              <MenuItem value="">All Academic Years</MenuItem>
              <MenuItem value="2024-2025">2024-2025</MenuItem>
              <MenuItem value="2025-2026">2025-2026</MenuItem>
              <MenuItem value="2026-2027">2026-2027</MenuItem>
              <MenuItem value="2027-2028">2027-2028</MenuItem>
            </Select>
          </FormControl>
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={handleExportMonitoringSheet}
          >
            Export Monitoring Sheet
          </Button>
        </Box>
      </Box>

      {/* Summary Cards */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center">
                <PeopleIcon color="primary" sx={{ mr: 2 }} />
                <Box>
                  <Typography variant="h6">{loadDistribution.length}</Typography>
                  <Typography variant="body2" color="textSecondary">
                    Total Faculty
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
                <AssessmentIcon color="success" sx={{ mr: 2 }} />
                <Box>
                  <Typography variant="h6">
                    {loadDistribution.reduce((sum, f) => sum + f.totalLoad, 0)}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Total Load Hours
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
                    {loadDistribution.filter(f => {
                      const maxLoad = getMaxLoadForType(f.type);
                      return f.totalLoad >= maxLoad * 0.9;
                    }).length}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Near Max Load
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
                <SchoolIcon color="info" sx={{ mr: 2 }} />
                <Box>
                  <Typography variant="h6">
                    {Math.round(
                      loadDistribution.reduce((sum, f) => sum + f.totalLoad, 0) /
                      loadDistribution.length
                    )}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Avg Load per Faculty
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Load Distribution Table */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell sortDirection={loadSortBy === 'name' ? loadSortOrder : false}>
                <TableSortLabel
                  active={loadSortBy === 'name'}
                  direction={loadSortBy === 'name' ? loadSortOrder : 'asc'}
                  onClick={() => handleLoadSort('name')}
                >
                  Faculty Name
                </TableSortLabel>
              </TableCell>
              <TableCell sortDirection={loadSortBy === 'type' ? loadSortOrder : false}>
                <TableSortLabel
                  active={loadSortBy === 'type'}
                  direction={loadSortBy === 'type' ? loadSortOrder : 'asc'}
                  onClick={() => handleLoadSort('type')}
                >
                  Type
                </TableSortLabel>
              </TableCell>
              <TableCell sortDirection={loadSortBy === 'department' ? loadSortOrder : false}>
                <TableSortLabel
                  active={loadSortBy === 'department'}
                  direction={loadSortBy === 'department' ? loadSortOrder : 'asc'}
                  onClick={() => handleLoadSort('department')}
                >
                  Department
                </TableSortLabel>
              </TableCell>
              <TableCell sortDirection={loadSortBy === 'regularLoad' ? loadSortOrder : false}>
                <TableSortLabel
                  active={loadSortBy === 'regularLoad'}
                  direction={loadSortBy === 'regularLoad' ? loadSortOrder : 'asc'}
                  onClick={() => handleLoadSort('regularLoad')}
                >
                  Regular Load
                </TableSortLabel>
              </TableCell>
              <TableCell sortDirection={loadSortBy === 'extraLoad' ? loadSortOrder : false}>
                <TableSortLabel
                  active={loadSortBy === 'extraLoad'}
                  direction={loadSortBy === 'extraLoad' ? loadSortOrder : 'asc'}
                  onClick={() => handleLoadSort('extraLoad')}
                >
                  Extra Load
                </TableSortLabel>
              </TableCell>
              <TableCell sortDirection={loadSortBy === 'temporaryLoad' ? loadSortOrder : false}>
                <TableSortLabel
                  active={loadSortBy === 'temporaryLoad'}
                  direction={loadSortBy === 'temporaryLoad' ? loadSortOrder : 'asc'}
                  onClick={() => handleLoadSort('temporaryLoad')}
                >
                  Temporary Substitution
                </TableSortLabel>
              </TableCell>
              <TableCell sortDirection={loadSortBy === 'totalLoad' ? loadSortOrder : false}>
                <TableSortLabel
                  active={loadSortBy === 'totalLoad'}
                  direction={loadSortBy === 'totalLoad' ? loadSortOrder : 'asc'}
                  onClick={() => handleLoadSort('totalLoad')}
                >
                  Total Load
                </TableSortLabel>
              </TableCell>
              <TableCell sortDirection={loadSortBy === 'sections' ? loadSortOrder : false}>
                <TableSortLabel
                  active={loadSortBy === 'sections'}
                  direction={loadSortBy === 'sections' ? loadSortOrder : 'asc'}
                  onClick={() => handleLoadSort('sections')}
                >
                  Sections
                </TableSortLabel>
              </TableCell>
              <TableCell>Subjects to Teach</TableCell>
              <TableCell sortDirection={loadSortBy === 'status' ? loadSortOrder : false}>
                <TableSortLabel
                  active={loadSortBy === 'status'}
                  direction={loadSortBy === 'status' ? loadSortOrder : 'asc'}
                  onClick={() => handleLoadSort('status')}
                >
                  Status
                </TableSortLabel>
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {[...loadDistribution]
              .sort((a, b) => {
                const dir = loadSortOrder === 'asc' ? 1 : -1;
                switch (loadSortBy) {
                  case 'name':
                    return a.name.localeCompare(b.name) * dir;
                  case 'type':
                    return a.type.localeCompare(b.type) * dir;
                  case 'department':
                    return (a.department || '').localeCompare(b.department || '') * dir;
                  case 'regularLoad':
                    return (a.regularLoad - b.regularLoad) * dir;
                  case 'extraLoad':
                    return (a.extraLoad - b.extraLoad) * dir;
                  case 'temporaryLoad':
                    return ((a.temporaryLoad ?? 0) - (b.temporaryLoad ?? 0)) * dir;
                  case 'totalLoad':
                    return (a.totalLoad - b.totalLoad) * dir;
                  case 'sections':
                    return ((a.sections ?? a.assignments ?? 0) - (b.sections ?? b.assignments ?? 0)) * dir;
                  case 'status': {
                    const maxA = getMaxLoadForType(a.type);
                    const maxB = getMaxLoadForType(b.type);
                    const pctA = maxA > 0 ? a.totalLoad / maxA : 0;
                    const pctB = maxB > 0 ? b.totalLoad / maxB : 0;
                    if (pctA !== pctB) return (pctA - pctB) * dir;
                    return (a.totalLoad - b.totalLoad) * dir;
                  }
                  default:
                    return 0;
                }
              })
              .map((faculty) => {
              const maxLoad = getMaxLoadForType(faculty.type);
              const loadStatus = getLoadStatus(faculty.totalLoad, maxLoad);
              
              return (
                <TableRow key={faculty.facultyId}>
                  <TableCell>
                    <Typography variant="body2" fontWeight="medium">
                      {faculty.name}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={faculty.type}
                      color={getTypeColor(faculty.type) as any}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>{faculty.department}</TableCell>
                  <TableCell>{faculty.regularLoad} hrs</TableCell>
                  <TableCell>{faculty.extraLoad} hrs</TableCell>
                  <TableCell>{faculty.temporaryLoad ?? 0} hrs</TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight="medium">
                      {faculty.totalLoad}/{maxLoad} hrs
                    </Typography>
                  </TableCell>
                  <TableCell>{faculty.sections ?? faculty.assignments}</TableCell>
                  <TableCell>
                    {faculty.subjects && faculty.subjects.length > 0 ? (
                      <Box display="flex" gap={0.5} flexWrap="wrap" alignItems="center">
                        {Array.from(
                          new Set(faculty.subjects.map((s) => `${s.courseCode} (${s.section})`))
                        )
                          .slice(0, 3)
                          .map((label) => (
                            <Chip
                              key={label}
                              label={label}
                              size="small"
                              variant="outlined"
                              onClick={() => setSelectedFacultySubjects(faculty)}
                            />
                          ))}
                        <Button
                          size="small"
                          onClick={() => setSelectedFacultySubjects(faculty)}
                          sx={{ minWidth: 'auto', px: 0.75, fontSize: '0.75rem' }}
                        >
                          Details
                        </Button>
                      </Box>
                    ) : (
                      <Typography variant="caption" color="text.secondary">
                        No subjects
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={loadStatus.label}
                      color={loadStatus.color as any}
                      size="small"
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );

  const renderComplianceReport = () => {
    const violations = complianceReport?.violations || [];
    const filteredViolations =
      complianceFilters.violationType === 'All'
        ? violations
        : violations.filter((v) => v.type === complianceFilters.violationType);

    const singleClassCount = violations.filter((v) => v.type === 'Single Class in a Day').length;
    const excessiveBreakCount = violations.filter((v) => v.type === 'Break Exceeds 3 Hours').length;
    const overloadedCount = violations.filter((v) => v.type === 'Overloaded Faculty').length;
    const roomConflictCount = violations.filter((v) => v.type === 'Room Conflict').length;
    const scheduleConflictCount = violations.filter((v) => v.type === 'Schedule Conflict').length;

    return (
      <Box>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={3} flexWrap="wrap" gap={2}>
          <Box>
            <Typography variant="h5">
              Compliance & Schedule Rule Checker
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Checks approved/active assignments for room conflicts, schedule conflicts, single-class days per section, section breaks over 3 hours, and faculty load limits.
            </Typography>
          </Box>
          <Box display="flex" gap={1.5} flexWrap="wrap">
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <InputLabel>Semester</InputLabel>
              <Select
                value={complianceFilters.semester}
                label="Semester"
                onChange={(e) =>
                  setComplianceFilters({ ...complianceFilters, semester: e.target.value })
                }
              >
                <MenuItem value="">All Semesters</MenuItem>
                <MenuItem value="First">First Semester</MenuItem>
                <MenuItem value="Second">Second Semester</MenuItem>
                <MenuItem value="Summer">Summer</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel>Academic Year</InputLabel>
              <Select
                value={complianceFilters.academicYear}
                label="Academic Year"
                onChange={(e) =>
                  setComplianceFilters({ ...complianceFilters, academicYear: e.target.value })
                }
              >
                <MenuItem value="">All Academic Years</MenuItem>
                <MenuItem value="2024-2025">2024-2025</MenuItem>
                <MenuItem value="2025-2026">2025-2026</MenuItem>
                <MenuItem value="2026-2027">2026-2027</MenuItem>
                <MenuItem value="2027-2028">2027-2028</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 195 }}>
              <InputLabel>Rule Filter</InputLabel>
              <Select
                value={complianceFilters.violationType}
                label="Rule Filter"
                onChange={(e) =>
                  setComplianceFilters({ ...complianceFilters, violationType: e.target.value })
                }
              >
                <MenuItem value="All">All Violations ({violations.length})</MenuItem>
                <MenuItem value="Single Class in a Day">
                  1 Class / Day ({singleClassCount})
                </MenuItem>
                <MenuItem value="Break Exceeds 3 Hours">
                  Break &gt; 3 Hours ({excessiveBreakCount})
                </MenuItem>
                <MenuItem value="Overloaded Faculty">
                  Overloaded Faculty ({overloadedCount})
                </MenuItem>
                <MenuItem value="Room Conflict">
                  Room Conflict ({roomConflictCount})
                </MenuItem>
                <MenuItem value="Schedule Conflict">
                  Schedule Conflict ({scheduleConflictCount})
                </MenuItem>
              </Select>
            </FormControl>
          </Box>
        </Box>

        {complianceReport && (
          <>
            {/* Compliance Summary */}
            <Grid container spacing={2.5} sx={{ mb: 3 }}>
              <Grid item xs={12} sm={6} md={2}>
                <Card>
                  <CardContent>
                    <Box display="flex" alignItems="center">
                      {violations.length === 0 ? (
                        <CheckIcon color="success" sx={{ mr: 1.5 }} />
                      ) : (
                        <ErrorIcon color="error" sx={{ mr: 1.5 }} />
                      )}
                      <Box>
                        <Typography variant="h6">{violations.length}</Typography>
                        <Typography variant="body2" color="textSecondary">
                          Total Violations
                        </Typography>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>

              <Grid item xs={12} sm={6} md={2}>
                <Card>
                  <CardContent>
                    <Box display="flex" alignItems="center">
                      <ErrorIcon color={roomConflictCount > 0 ? 'error' : 'success'} sx={{ mr: 1.5 }} />
                      <Box>
                        <Typography variant="h6">{roomConflictCount}</Typography>
                        <Typography variant="body2" color="textSecondary">
                          Room Conflicts
                        </Typography>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>

              <Grid item xs={12} sm={6} md={2}>
                <Card>
                  <CardContent>
                    <Box display="flex" alignItems="center">
                      <ErrorIcon color={scheduleConflictCount > 0 ? 'error' : 'success'} sx={{ mr: 1.5 }} />
                      <Box>
                        <Typography variant="h6">{scheduleConflictCount}</Typography>
                        <Typography variant="body2" color="textSecondary">
                          Schedule Conflicts
                        </Typography>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>

              <Grid item xs={12} sm={6} md={2}>
                <Card>
                  <CardContent>
                    <Box display="flex" alignItems="center">
                      <WarningIcon color={singleClassCount > 0 ? 'warning' : 'success'} sx={{ mr: 1.5 }} />
                      <Box>
                        <Typography variant="h6">{singleClassCount}</Typography>
                        <Typography variant="body2" color="textSecondary">
                          1 Class in a Day
                        </Typography>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>

              <Grid item xs={12} sm={6} md={2}>
                <Card>
                  <CardContent>
                    <Box display="flex" alignItems="center">
                      <ScheduleIcon color={excessiveBreakCount > 0 ? 'error' : 'success'} sx={{ mr: 1.5 }} />
                      <Box>
                        <Typography variant="h6">{excessiveBreakCount}</Typography>
                        <Typography variant="body2" color="textSecondary">
                          Break &gt; 3 Hours
                        </Typography>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>

              <Grid item xs={12} sm={6} md={2}>
                <Card>
                  <CardContent>
                    <Box display="flex" alignItems="center">
                      <NightIcon color="info" sx={{ mr: 1.5 }} />
                      <Box>
                        <Typography variant="h6">
                          {complianceReport.nightClassCoverage.percentage}%
                        </Typography>
                        <Typography variant="body2" color="textSecondary">
                          Night Coverage
                        </Typography>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>

            {/* Violations List */}
            {filteredViolations.length > 0 ? (
              <Card sx={{ mb: 3 }}>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Policy Violations Detected ({filteredViolations.length})
                  </Typography>
                  <List>
                    {filteredViolations.map((violation, index) => (
                      <React.Fragment key={index}>
                        <ListItem>
                          <ListItemIcon>
                            <ErrorIcon color="error" />
                          </ListItemIcon>
                          <ListItemText
                            primary={
                              <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
                                <Chip label={violation.type} size="small" color="error" variant="outlined" />
                                {violation.faculty && (
                                  <Typography variant="subtitle2" fontWeight={600}>
                                    {violation.faculty}
                                  </Typography>
                                )}
                                {violation.section && !violation.faculty && (
                                  <Typography variant="subtitle2" fontWeight={600}>
                                    Section {violation.section}
                                  </Typography>
                                )}
                                {violation.course && (
                                  <Typography variant="caption" color="text.secondary">
                                    • {violation.course}
                                  </Typography>
                                )}
                              </Box>
                            }
                            secondary={violation.reason}
                          />
                        </ListItem>
                        {index < filteredViolations.length - 1 && <Divider />}
                      </React.Fragment>
                    ))}
                  </List>
                </CardContent>
              </Card>
            ) : (
              <Alert severity="success" sx={{ mb: 3 }}>
                No policy violations detected for the selected filter!
              </Alert>
            )}

          {/* Night Class Coverage */}
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Night Class Coverage Analysis
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={4}>
                  <Typography variant="body2">
                    <strong>Total Night Classes Required:</strong> {complianceReport.nightClassCoverage.total}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Typography variant="body2">
                    <strong>Currently Covered:</strong> {complianceReport.nightClassCoverage.covered}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Typography variant="body2">
                    <strong>Coverage Percentage:</strong> {complianceReport.nightClassCoverage.percentage}%
                  </Typography>
                </Grid>
              </Grid>

              {complianceReport.nightClassCoverage.uncovered.length > 0 && (
                <Box mt={2}>
                  <Typography variant="subtitle2" gutterBottom>
                    Uncovered Night Classes:
                  </Typography>
                  <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Course Code</TableCell>
                          <TableCell>Course Name</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {complianceReport.nightClassCoverage.uncovered.map((course) => (
                          <TableRow key={course.id}>
                            <TableCell>{course.code}</TableCell>
                            <TableCell>{course.name}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Box>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </Box>
    );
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
      <Typography variant="h4" gutterBottom>
        Reports & Analytics
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={selectedTab} onChange={(_, newValue) => setSelectedTab(newValue)}>
          <Tab label="Load Distribution" />
          <Tab label="Compliance & Rule Checker" />
          <Tab label="Section Report" />
        </Tabs>
      </Box>

      {selectedTab === 0 && renderLoadDistributionReport()}
      {selectedTab === 1 && renderComplianceReport()}
      {selectedTab === 2 && renderSectionReport()}

      {/* Details Dialog */}
      <Dialog open={detailsDialogOpen} onClose={() => setDetailsDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Violation Details</DialogTitle>
        <DialogContent>
          {selectedDetails && (
            <List>
              {selectedDetails.map((detail: any, index: number) => (
                <ListItem key={index}>
                  <ListItemText
                    primary={detail.type}
                    secondary={detail.reason}
                  />
                </ListItem>
              ))}
            </List>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailsDialogOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Faculty Teaching Subjects Dialog */}
      <Dialog
        open={Boolean(selectedFacultySubjects)}
        onClose={() => setSelectedFacultySubjects(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Subjects to Teach — {selectedFacultySubjects?.name}
        </DialogTitle>
        <DialogContent>
          {selectedFacultySubjects && (
            <>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {selectedFacultySubjects.type} • Regular: {selectedFacultySubjects.regularLoad}h | Extra:{' '}
                {selectedFacultySubjects.extraLoad}h | Temp. Sub: {selectedFacultySubjects.temporaryLoad ?? 0}h
              </Typography>
              <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Subject</TableCell>
                      <TableCell>Section</TableCell>
                      <TableCell>Schedule</TableCell>
                      <TableCell>Room</TableCell>
                      <TableCell>Load Type</TableCell>
                      <TableCell align="center">Hours</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(selectedFacultySubjects.subjects || []).map((subj, idx) => (
                      <TableRow key={idx}>
                        <TableCell>
                          <Typography variant="body2" fontWeight={600}>
                            {subj.courseCode}
                          </Typography>
                          {subj.courseName && (
                            <Typography variant="caption" color="text.secondary">
                              {subj.courseName}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>{subj.section}</TableCell>
                        <TableCell>
                          {subj.day} {subj.time}
                        </TableCell>
                        <TableCell>{subj.room}</TableCell>
                        <TableCell>
                          <Chip label={subj.loadType} size="small" variant="outlined" />
                        </TableCell>
                        <TableCell align="center">{subj.hours}h</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelectedFacultySubjects(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Reports;