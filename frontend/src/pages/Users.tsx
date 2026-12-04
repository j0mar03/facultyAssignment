import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  Alert,
  CircularProgress,
  Switch,
  FormControlLabel,
  Tooltip,
  OutlinedInput,
  Checkbox,
  ListItemText,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  AdminPanelSettings as AdminIcon,
} from '@mui/icons-material';
import { getUsers, createUser, updateUser, deleteUser } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import ConfirmDialog from '../components/ConfirmDialog';
import toast from 'react-hot-toast';

interface ManagedUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  role: 'Admin' | 'Chair' | 'Dean' | 'Faculty';
  department?: string;
  college?: string;
  managedPrograms: string[];
  managedDepartments: string[];
  isActive: boolean;
}

const PROGRAM_OPTIONS = [
  { code: 'DCPET', label: 'DCPET — Diploma in Computer Engineering Technology', dept: 'Department Of Computer And Electronics Engineering Technology' },
  { code: 'DECET', label: 'DECET — Diploma in Electronics Engineering Technology', dept: 'Department Of Computer And Electronics Engineering Technology' },
  { code: 'DEMET', label: 'DEMET / DMET — Diploma in Mechanical Engineering Technology', dept: 'Mechanical Engineering Department' },
  { code: 'DEET', label: 'DEET — Diploma in Electrical Engineering Technology', dept: 'Electrical Engineering Department' },
  { code: 'DOMT', label: 'DOMT — Diploma in Office Management Technology', dept: 'Office Management Technology Department' },
  { code: 'DIT', label: 'DIT — Diploma in Information Technology', dept: 'Information Technology Department' },
];

const DEPARTMENT_OPTIONS = [
  'Department Of Computer And Electronics Engineering Technology',
  'Mechanical Engineering Department',
  'Electrical Engineering Department',
  'Office Management Technology Department',
  'Information Technology Department',
  'DEMET',
  'DEET',
  'DCEET',
  'DOMT',
  'DIT',
];

const Users: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedUser | null>(null);

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    role: 'Chair' as ManagedUser['role'],
    department: '',
    college: 'Institute of Technology',
    managedPrograms: [] as string[],
    managedDepartments: [] as string[],
    isActive: true,
  });

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const data = await getUsers();
      setUsers(data || []);
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAdd = () => {
    setEditingUser(null);
    setFormData({
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      role: 'Chair',
      department: '',
      college: 'Institute of Technology',
      managedPrograms: [],
      managedDepartments: [],
      isActive: true,
    });
    setDialogOpen(true);
  };

  const handleOpenEdit = (u: ManagedUser) => {
    setEditingUser(u);
    setFormData({
      firstName: u.firstName || '',
      lastName: u.lastName || '',
      email: u.email || '',
      password: '',
      role: u.role,
      department: u.department || '',
      college: u.college || 'Institute of Technology',
      managedPrograms: u.managedPrograms || [],
      managedDepartments: u.managedDepartments || [],
      isActive: u.isActive,
    });
    setDialogOpen(true);
  };

  const handleProgramsChange = (selectedCodes: string[]) => {
    const autoDepts = Array.from(
      new Set([
        ...formData.managedDepartments,
        ...selectedCodes
          .map((code) => PROGRAM_OPTIONS.find((p) => p.code === code)?.dept)
          .filter(Boolean) as string[],
      ])
    );
    setFormData({
      ...formData,
      managedPrograms: selectedCodes,
      managedDepartments: autoDepts,
      department: formData.department || autoDepts[0] || '',
    });
  };

  const handleSave = async () => {
    if (!formData.firstName.trim() || !formData.lastName.trim() || !formData.email.trim()) {
      toast.error('First name, last name, and email are required.');
      return;
    }
    if (!editingUser && !formData.password.trim()) {
      toast.error('Password is required when creating a new user.');
      return;
    }

    try {
      setSaving(true);
      const payload: any = {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim(),
        role: formData.role,
        department: formData.department.trim(),
        college: formData.college.trim() || 'Institute of Technology',
        managedPrograms: formData.role === 'Chair' ? formData.managedPrograms : [],
        managedDepartments: formData.role === 'Chair' ? formData.managedDepartments : [],
        isActive: formData.isActive,
      };
      if (formData.password.trim()) {
        payload.password = formData.password.trim();
      }

      if (editingUser) {
        await updateUser(editingUser.id, payload);
        toast.success('User updated successfully.');
      } else {
        await createUser(payload);
        toast.success('User created successfully.');
      }

      setDialogOpen(false);
      await fetchUsers();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to save user');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setSaving(true);
      await deleteUser(deleteTarget.id);
      toast.success(`Deleted user ${deleteTarget.fullName}.`);
      setDeleteTarget(null);
      await fetchUsers();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to delete user');
    } finally {
      setSaving(false);
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'Admin':
        return 'error';
      case 'Chair':
        return 'primary';
      case 'Dean':
        return 'secondary';
      default:
        return 'default';
    }
  };

  if (currentUser?.role !== 'Admin') {
    return (
      <Alert severity="error">
        Admin access is required to manage system users.
      </Alert>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3} flexWrap="wrap" gap={2}>
        <Box>
          <Box display="flex" alignItems="center" gap={1}>
            <AdminIcon color="primary" />
            <Typography variant="h4">User Management</Typography>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Manage Admin, Dean, Faculty, and Chairperson accounts and assign each Chairperson's handled programs and departments.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={handleOpenAdd}>
          Add User
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box display="flex" justifyContent="center" py={6}>
          <CircularProgress />
        </Box>
      ) : (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Role</TableCell>
                <TableCell>Managed Programs & Departments</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600}>
                      {u.fullName}
                    </Typography>
                    {u.department && (
                      <Typography variant="caption" color="text.secondary">
                        {u.department}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>
                    <Chip label={u.role} size="small" color={getRoleColor(u.role) as any} />
                  </TableCell>
                  <TableCell>
                    {u.role === 'Chair' ? (
                      <Box display="flex" flexDirection="column" gap={0.5}>
                        <Box display="flex" gap={0.5} flexWrap="wrap">
                          {(u.managedPrograms || []).map((prog) => (
                            <Chip key={prog} label={prog} size="small" color="primary" variant="outlined" />
                          ))}
                        </Box>
                        {(u.managedDepartments || []).length > 0 && (
                          <Typography variant="caption" color="text.secondary">
                            Depts: {u.managedDepartments.join(', ')}
                          </Typography>
                        )}
                      </Box>
                    ) : (
                      <Typography variant="caption" color="text.secondary">
                        {u.role === 'Admin' || u.role === 'Dean' ? 'All Programs / Departments' : u.department || '—'}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={u.isActive ? 'Active' : 'Inactive'}
                      size="small"
                      color={u.isActive ? 'success' : 'default'}
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell align="center">
                    <Tooltip title="Edit User">
                      <IconButton size="small" onClick={() => handleOpenEdit(u)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    {u.id !== currentUser?.id && (
                      <Tooltip title="Delete User">
                        <IconButton size="small" color="error" onClick={() => setDeleteTarget(u)}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Add / Edit User Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingUser ? 'Edit User' : 'Add New User'}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="First Name"
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                required
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Last Name"
                value={formData.lastName}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                required
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label={editingUser ? 'New Password (optional)' : 'Password'}
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required={!editingUser}
                helperText={editingUser ? 'Leave blank to keep current password' : ''}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Role</InputLabel>
                <Select
                  value={formData.role}
                  label="Role"
                  onChange={(e) =>
                    setFormData({ ...formData, role: e.target.value as ManagedUser['role'] })
                  }
                >
                  <MenuItem value="Admin">Admin (Full System Access)</MenuItem>
                  <MenuItem value="Chair">Chairperson (Scoped to Programs/Depts)</MenuItem>
                  <MenuItem value="Dean">Dean (All Programs)</MenuItem>
                  <MenuItem value="Faculty">Faculty</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} display="flex" alignItems="center">
              <FormControlLabel
                control={
                  <Switch
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  />
                }
                label="Account Active"
              />
            </Grid>

            {formData.role === 'Chair' && (
              <>
                <Grid item xs={12}>
                  <Alert severity="info" sx={{ py: 0.5 }}>
                    Chairpersons only see and manage Faculty, Courses, Sections, Assignments, and Reports for their assigned Programs &amp; Departments.
                  </Alert>
                </Grid>
                <Grid item xs={12}>
                  <FormControl fullWidth>
                    <InputLabel>Managed Programs</InputLabel>
                    <Select
                      multiple
                      value={formData.managedPrograms}
                      onChange={(e) => handleProgramsChange(e.target.value as string[])}
                      input={<OutlinedInput label="Managed Programs" />}
                      renderValue={(selected) => (selected as string[]).join(', ')}
                    >
                      {PROGRAM_OPTIONS.map((p) => (
                        <MenuItem key={p.code} value={p.code}>
                          <Checkbox checked={formData.managedPrograms.includes(p.code)} />
                          <ListItemText primary={p.label} />
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12}>
                  <FormControl fullWidth>
                    <InputLabel>Managed Departments</InputLabel>
                    <Select
                      multiple
                      value={formData.managedDepartments}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          managedDepartments: e.target.value as string[],
                        })
                      }
                      input={<OutlinedInput label="Managed Departments" />}
                      renderValue={(selected) => (selected as string[]).join(', ')}
                    >
                      {DEPARTMENT_OPTIONS.map((dept) => (
                        <MenuItem key={dept} value={dept}>
                          <Checkbox checked={formData.managedDepartments.includes(dept)} />
                          <ListItemText primary={dept} />
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              </>
            )}

            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Primary Department (Optional)"
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} variant="contained" disabled={saving}>
            {saving ? 'Saving...' : editingUser ? 'Update User' : 'Create User'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete User"
        message={`Are you sure you want to delete ${deleteTarget?.fullName || ''}?`}
        confirmText="Delete"
        confirmColor="error"
        loading={saving}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
};

export default Users;
