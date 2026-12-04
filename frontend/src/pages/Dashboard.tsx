import React, { useEffect, useState } from 'react';
import {
  Grid,
  Card,
  CardContent,
  Typography,
  Box,
  LinearProgress,
  Alert,
  Chip,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Divider,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Tabs,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Tooltip,
  FormControlLabel,
  Switch,
} from '@mui/material';
import {
  People,
  Assignment,
  Warning,
  CheckCircle,
  MeetingRoom,
  ArrowForward,
  CalendarMonth,
  Assessment,
  PendingActions,
  PersonOff,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { fetchDashboardData, updateAssignment } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useTerm } from '../context/TermContext';
import toast from 'react-hot-toast';

interface DashboardStats {
  totalFaculty: number;
  facultyWithLoad: number;
  facultyWithoutLoad: number;
  totalCourses: number;
  totalAssignments: number;
  approvedAssignments: number;
  pendingAssignments: number;
  unassignedCount: number;
  tbaRoomCount: number;
  complianceIssues: number;
}

interface FacultyLoadItem {
  facultyId: string;
  name: string;
  type: string;
  department: string;
  regularLoad: number;
  extraLoad: number;
  temporaryLoad: number;
  totalLoad: number;
  maxLoad: number;
  isOverloaded: boolean;
  subjects?: string[];
}

interface UnassignedSubjectItem {
  id: string;
  courseCode: string;
  courseName: string;
  section: string;
  day: string;
  time: string;
  room: string;
  status: string;
  isServicing: boolean;
}

interface TbaRoomSubjectItem {
  id: string;
  courseCode: string;
  courseName: string;
  section: string;
  facultyName: string;
  day: string;
  time: string;
  status: string;
  isServicing: boolean;
  suggestedRooms: string[];
  availableRoomCount: number;
}

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { term } = useTerm();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [facultySummary, setFacultySummary] = useState<FacultyLoadItem[]>([]);
  const [unassignedSubjects, setUnassignedSubjects] = useState<UnassignedSubjectItem[]>([]);
  const [tbaRoomSubjects, setTbaRoomSubjects] = useState<TbaRoomSubjectItem[]>([]);
  const [subjectTab, setSubjectTab] = useState(0);
  const [nonServicingOnly, setNonServicingOnly] = useState(true);
  const [assigningRoomId, setAssigningRoomId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [semester, setSemester] = useState(term.semester);
  const [academicYear, setAcademicYear] = useState(term.academicYear);

  useEffect(() => {
    setSemester(term.semester);
    setAcademicYear(term.academicYear);
  }, [term.semester, term.academicYear]);

  useEffect(() => {
    loadDashboardData();
  }, [semester, academicYear]);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError('');
      const params: { semester?: string; academicYear?: string } = {};
      if (semester) params.semester = semester;
      if (academicYear) params.academicYear = academicYear;

      const data = await fetchDashboardData(params);
      setStats(data.stats);
      setFacultySummary(data.facultySummary || []);
      setUnassignedSubjects(data.unassignedSubjects || []);
      setTbaRoomSubjects(data.tbaRoomSubjects || []);
    } catch (err: any) {
      console.error('Failed to load dashboard data:', err);
      setError(err?.response?.data?.error || 'Failed to load dashboard summary');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickAssignRoom = async (item: TbaRoomSubjectItem, roomCode: string) => {
    try {
      setAssigningRoomId(item.id);
      await updateAssignment(item.id, { room: roomCode });
      toast.success(`Assigned Room ${roomCode} to ${item.courseCode} (${item.section})`);
      await loadDashboardData();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to assign room');
    } finally {
      setAssigningRoomId(null);
    }
  };

  const attentionItems = [
    stats && stats.pendingAssignments > 0
      ? {
          key: 'pending',
          icon: <PendingActions color="warning" />,
          title: `${stats.pendingAssignments} proposed class(es) waiting for approval`,
          subtitle: 'Review and approve proposed assignments so they appear on faculty schedules.',
          actionLabel: 'Review Assignments',
          path: '/assignments',
        }
      : null,
    stats && stats.unassignedCount > 0
      ? {
          key: 'unassigned',
          icon: <PersonOff color="warning" />,
          title: `${stats.unassignedCount} class(es) have no assigned faculty`,
          subtitle: 'Assign an instructor or mark as a servicing subject.',
          actionLabel: 'Assign Faculty',
          path: '/assignments',
        }
      : null,
    stats && stats.tbaRoomCount > 0
      ? {
          key: 'rooms',
          icon: <MeetingRoom color="info" />,
          title: `${stats.tbaRoomCount} approved class(es) still have Room: TBA`,
          subtitle: 'Assign available rooms to finalize the timetable.',
          actionLabel: 'Check Rooms',
          path: '/rooms',
        }
      : null,
    stats && stats.complianceIssues > 0
      ? {
          key: 'overloaded',
          icon: <Warning color="error" />,
          title: `${stats.complianceIssues} faculty member(s) exceed their load limit`,
          subtitle: 'Check Load Distribution in Reports to balance teaching hours.',
          actionLabel: 'View Reports',
          path: '/reports',
        }
      : null,
  ].filter(Boolean) as Array<{
    key: string;
    icon: React.ReactNode;
    title: string;
    subtitle: string;
    actionLabel: string;
    path: string;
  }>;

  const firstName = user?.name?.split(' ')[0] || 'there';

  return (
    <Box>
      {/* Header + Term Filter */}
      <Box
        display="flex"
        justifyContent="space-between"
        alignItems="flex-start"
        flexWrap="wrap"
        gap={2}
        mb={3}
      >
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Welcome back, {firstName}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Quick overview of faculty loading, class approvals, and room readiness
            {semester && academicYear ? ` for ${semester} Semester, AY ${academicYear}` : ''}.
          </Typography>
        </Box>

        <Box display="flex" gap={1.5} flexWrap="wrap">
          <FormControl size="small" sx={{ minWidth: 160 }}>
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
          <FormControl size="small" sx={{ minWidth: 165 }}>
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
        </Box>
      </Box>

      {loading && <LinearProgress sx={{ mb: 2, borderRadius: 2 }} />}
      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* 4 Clear Summary Cards */}
      <Grid container spacing={2.5} mb={3}>
        <Grid item xs={12} sm={6} md={3}>
          <Card
            sx={{ cursor: 'pointer', height: '100%', '&:hover': { boxShadow: 4 } }}
            onClick={() => navigate('/faculty')}
          >
            <CardContent>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={1.5}>
                <Typography variant="subtitle2" color="text.secondary">
                  Faculty with Load
                </Typography>
                <People color="primary" />
              </Box>
              <Typography variant="h4" fontWeight={700}>
                {stats?.facultyWithLoad ?? 0}
                <Typography component="span" variant="h6" color="text.secondary">
                  {' '}/ {stats?.totalFaculty ?? 0}
                </Typography>
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                {stats?.facultyWithoutLoad
                  ? `${stats.facultyWithoutLoad} active faculty have no classes yet`
                  : 'All active faculty have assigned classes'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card
            sx={{ cursor: 'pointer', height: '100%', '&:hover': { boxShadow: 4 } }}
            onClick={() => navigate('/assignments')}
          >
            <CardContent>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={1.5}>
                <Typography variant="subtitle2" color="text.secondary">
                  Approved Classes
                </Typography>
                <Assignment color="primary" />
              </Box>
              <Typography variant="h4" fontWeight={700}>
                {stats?.approvedAssignments ?? 0}
                <Typography component="span" variant="h6" color="text.secondary">
                  {' '}/ {stats?.totalAssignments ?? 0}
                </Typography>
              </Typography>
              <Box display="flex" gap={0.75} flexWrap="wrap" mt={1}>
                <Chip
                  label={`${stats?.pendingAssignments ?? 0} pending`}
                  size="small"
                  color={stats?.pendingAssignments ? 'warning' : 'default'}
                />
                {stats && stats.unassignedCount > 0 && (
                  <Chip
                    label={`${stats.unassignedCount} unassigned`}
                    size="small"
                    color="error"
                    variant="outlined"
                  />
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card
            sx={{ cursor: 'pointer', height: '100%', '&:hover': { boxShadow: 4 } }}
            onClick={() => navigate('/rooms')}
          >
            <CardContent>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={1.5}>
                <Typography variant="subtitle2" color="text.secondary">
                  Room Readiness
                </Typography>
                <MeetingRoom color={stats?.tbaRoomCount ? 'warning' : 'success'} />
              </Box>
              <Typography
                variant="h4"
                fontWeight={700}
                color={stats?.tbaRoomCount ? 'warning.main' : 'success.main'}
              >
                {stats?.tbaRoomCount === 0 ? 'Ready' : `${stats?.tbaRoomCount ?? 0} TBA`}
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                {stats?.tbaRoomCount
                  ? 'Approved classes waiting for a room assignment'
                  : 'All approved classes have rooms assigned'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card
            sx={{ cursor: 'pointer', height: '100%', '&:hover': { boxShadow: 4 } }}
            onClick={() => navigate('/reports')}
          >
            <CardContent>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={1.5}>
                <Typography variant="subtitle2" color="text.secondary">
                  Load Limits
                </Typography>
                {stats?.complianceIssues ? (
                  <Warning color="error" />
                ) : (
                  <CheckCircle color="success" />
                )}
              </Box>
              <Typography
                variant="h4"
                fontWeight={700}
                color={stats?.complianceIssues ? 'error.main' : 'success.main'}
              >
                {stats?.complianceIssues ? `${stats.complianceIssues} Over` : 'OK'}
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                {stats?.complianceIssues
                  ? 'Faculty exceeding regular + extra hour limits'
                  : 'All faculty are within their load limits'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Two-Column Actionable Panels */}
      <Grid container spacing={3}>
        {/* Left: Things That Need Attention */}
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Things That Need Attention
              </Typography>
              <Typography variant="body2" color="text.secondary" mb={2}>
                Tasks to complete before finalizing the schedule for this term.
              </Typography>
              <Divider sx={{ mb: 1.5 }} />

              {attentionItems.length === 0 ? (
                <Box
                  sx={{
                    py: 4,
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 1,
                  }}
                >
                  <CheckCircle color="success" sx={{ fontSize: 40 }} />
                  <Typography variant="subtitle1" fontWeight={600}>
                    All caught up for this term!
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    No pending approvals, unassigned classes, or overloaded faculty.
                  </Typography>
                </Box>
              ) : (
                <List disablePadding>
                  {attentionItems.map((item, idx) => (
                    <React.Fragment key={item.key}>
                      <ListItem
                        sx={{ px: 0, py: 1.5, alignItems: 'flex-start' }}
                        secondaryAction={
                          <Button
                            size="small"
                            variant="outlined"
                            endIcon={<ArrowForward fontSize="small" />}
                            onClick={() => navigate(item.path)}
                          >
                            {item.actionLabel}
                          </Button>
                        }
                      >
                        <ListItemIcon sx={{ minWidth: 40, mt: 0.5 }}>{item.icon}</ListItemIcon>
                        <ListItemText
                          primary={
                            <Typography variant="body2" fontWeight={600} sx={{ pr: 16 }}>
                              {item.title}
                            </Typography>
                          }
                          secondary={
                            <Typography variant="caption" color="text.secondary" sx={{ pr: 16, display: 'block' }}>
                              {item.subtitle}
                            </Typography>
                          }
                        />
                      </ListItem>
                      {idx < attentionItems.length - 1 && <Divider />}
                    </React.Fragment>
                  ))}
                </List>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Right: Faculty Load Progress */}
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={0.5}>
                <Typography variant="h6">Faculty Load Overview</Typography>
                <Button
                  size="small"
                  endIcon={<ArrowForward fontSize="small" />}
                  onClick={() => navigate('/reports')}
                >
                  Full Report
                </Button>
              </Box>
              <Typography variant="body2" color="text.secondary" mb={2}>
                Approved hours assigned per faculty compared to their maximum limit.
              </Typography>
              <Divider sx={{ mb: 2 }} />

              {facultySummary.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                  No faculty load records for this term yet.
                </Typography>
              ) : (
                <Box display="flex" flexDirection="column" gap={1.75}>
                  {facultySummary.map((f) => {
                    const pct = f.maxLoad > 0 ? Math.min(100, Math.round((f.totalLoad / f.maxLoad) * 100)) : 0;
                    const barColor = f.isOverloaded
                      ? 'error'
                      : pct >= 90
                      ? 'warning'
                      : 'primary';

                    return (
                      <Box key={f.facultyId}>
                        <Box display="flex" justifyContent="space-between" alignItems="center" mb={0.5}>
                          <Box>
                            <Typography variant="body2" fontWeight={600}>
                              {f.name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {f.type} • Reg: {f.regularLoad}h | Extra: {f.extraLoad}h
                              {f.temporaryLoad > 0 ? ` | Temp Sub: ${f.temporaryLoad}h` : ''}
                            </Typography>
                          </Box>
                          <Chip
                            label={`${f.totalLoad}/${f.maxLoad} hrs`}
                            size="small"
                            color={barColor}
                            variant={f.totalLoad === 0 ? 'outlined' : 'filled'}
                          />
                        </Box>
                        <LinearProgress
                          variant="determinate"
                          value={pct}
                          color={barColor}
                          sx={{ height: 7, borderRadius: 4, bgcolor: 'rgba(15, 23, 42, 0.06)' }}
                        />
                        {f.subjects && f.subjects.length > 0 && (
                          <Box display="flex" gap={0.5} flexWrap="wrap" mt={0.75}>
                            {f.subjects.map((subj) => (
                              <Chip
                                key={subj}
                                label={subj}
                                size="small"
                                variant="outlined"
                                sx={{ height: 20, fontSize: '0.7rem' }}
                              />
                            ))}
                          </Box>
                        )}
                      </Box>
                    );
                  })}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Non-Servicing Subjects Needing Faculty or Room */}
      <Card sx={{ mt: 3 }}>
        <CardContent>
          <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.5} mb={1.5}>
            <Box>
              <Typography variant="h6">
                Subjects Needing Faculty or Room
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Highlights non-servicing classes missing a faculty member or assigned to Room: TBA with available room suggestions.
              </Typography>
            </Box>
            {subjectTab === 1 && (
              <FormControlLabel
                control={
                  <Switch
                    checked={nonServicingOnly}
                    onChange={(e) => setNonServicingOnly(e.target.checked)}
                    size="small"
                  />
                }
                label="Non-Servicing Only"
              />
            )}
          </Box>

          <Tabs
            value={subjectTab}
            onChange={(_, v) => setSubjectTab(v)}
            sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab label={`Missing Faculty (${unassignedSubjects.length})`} />
            <Tab
              label={`TBA Room & Suggestions (${
                nonServicingOnly
                  ? tbaRoomSubjects.filter((s) => !s.isServicing).length
                  : tbaRoomSubjects.length
              })`}
            />
          </Tabs>

          {subjectTab === 0 ? (
            unassignedSubjects.length === 0 ? (
              <Alert severity="success">
                All non-servicing classes for this term have an assigned faculty!
              </Alert>
            ) : (
              <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 340 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Course</TableCell>
                      <TableCell>Section</TableCell>
                      <TableCell>Schedule</TableCell>
                      <TableCell>Room</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Action</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {unassignedSubjects.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <Typography variant="body2" fontWeight={600}>
                            {item.courseCode}
                          </Typography>
                          {item.courseName && (
                            <Typography variant="caption" color="text.secondary">
                              {item.courseName}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>{item.section}</TableCell>
                        <TableCell>
                          {item.day} {item.time}
                        </TableCell>
                        <TableCell>{item.room}</TableCell>
                        <TableCell>
                          <Chip
                            label={item.status}
                            size="small"
                            color={item.status === 'Proposed' ? 'warning' : 'info'}
                            variant="outlined"
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => navigate('/assignments')}
                          >
                            Assign Faculty
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )
          ) : (() => {
            const visibleTba = nonServicingOnly
              ? tbaRoomSubjects.filter((s) => !s.isServicing)
              : tbaRoomSubjects;

            return visibleTba.length === 0 ? (
              <Alert severity="success">
                No {nonServicingOnly ? 'non-servicing ' : ''}classes with Room: TBA for this term!
              </Alert>
            ) : (
              <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 380 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Course</TableCell>
                      <TableCell>Section</TableCell>
                      <TableCell>Faculty</TableCell>
                      <TableCell>Schedule</TableCell>
                      <TableCell>Suggested Available Rooms (Click to Assign)</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {visibleTba.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <Box display="flex" alignItems="center" gap={0.75} flexWrap="wrap">
                            <Typography variant="body2" fontWeight={600}>
                              {item.courseCode}
                            </Typography>
                            {item.isServicing && (
                              <Chip label="Servicing" size="small" variant="outlined" />
                            )}
                          </Box>
                          {item.courseName && (
                            <Typography variant="caption" color="text.secondary">
                              {item.courseName}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>{item.section}</TableCell>
                        <TableCell>{item.facultyName}</TableCell>
                        <TableCell>
                          {item.day} {item.time}
                        </TableCell>
                        <TableCell>
                          {item.suggestedRooms.length === 0 ? (
                            <Typography variant="caption" color="error">
                              No rooms free at this time
                            </Typography>
                          ) : (
                            <Box display="flex" gap={0.75} flexWrap="wrap" alignItems="center">
                              {item.suggestedRooms.map((roomCode) => (
                                <Tooltip key={roomCode} title={`Click to assign Room ${roomCode}`}>
                                  <Chip
                                    label={roomCode}
                                    size="small"
                                    color="success"
                                    variant="outlined"
                                    clickable
                                    disabled={assigningRoomId === item.id}
                                    onClick={() => handleQuickAssignRoom(item, roomCode)}
                                  />
                                </Tooltip>
                              ))}
                              {item.availableRoomCount > item.suggestedRooms.length && (
                                <Typography variant="caption" color="text.secondary">
                                  +{item.availableRoomCount - item.suggestedRooms.length} more
                                </Typography>
                              )}
                            </Box>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            );
          })()}
        </CardContent>
      </Card>

      {/* Quick Navigation */}
      <Box mt={3} display="flex" gap={1.5} flexWrap="wrap">
        <Button
          variant="contained"
          startIcon={<Assignment />}
          onClick={() => navigate('/assignments')}
        >
          Manage Assignments
        </Button>
        <Button
          variant="outlined"
          startIcon={<CalendarMonth />}
          onClick={() => navigate('/schedule')}
        >
          View Master Schedule
        </Button>
        <Button
          variant="outlined"
          startIcon={<People />}
          onClick={() => navigate('/faculty')}
        >
          Faculty Schedules
        </Button>
        <Button
          variant="outlined"
          startIcon={<Assessment />}
          onClick={() => navigate('/reports')}
        >
          Load Reports
        </Button>
      </Box>
    </Box>
  );
};

export default Dashboard;
