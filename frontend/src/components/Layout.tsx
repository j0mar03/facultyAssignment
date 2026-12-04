import React, { useState } from 'react';
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  List,
  Typography,
  Divider,
  IconButton,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Avatar,
  Chip,
  Tooltip,
  FormControl,
  Select,
  MenuItem as MuiMenuItem,
} from '@mui/material';
import {
  Menu as MenuIcon,
  Dashboard,
  People,
  School,
  Assignment,
  CalendarMonth,
  Assessment,
  Logout,
  MeetingRoom,
  ChevronLeft,
  ChevronRight,
  ManageAccounts,
} from '@mui/icons-material';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAppDispatch } from '../hooks/redux';
import { useAuth } from '../hooks/useAuth';
import { useTerm } from '../context/TermContext';
import { logout } from '../store/slices/authSlice';

const expandedDrawerWidth = 240;
const collapsedDrawerWidth = 72;

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const { term, setTerm } = useTerm();

  const currentDrawerWidth = desktopCollapsed ? collapsedDrawerWidth : expandedDrawerWidth;

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleProfileMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleProfileMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    handleProfileMenuClose();
    dispatch(logout());
    navigate('/login');
  };

  const menuItems = [
    { text: 'Dashboard', title: 'Dashboard Overview', icon: <Dashboard />, path: '/' },
    { text: 'Faculty', title: 'Faculty & Individual Loads', icon: <People />, path: '/faculty' },
    { text: 'Subjects', title: 'Subject Catalog', icon: <School />, path: '/courses' },
    { text: 'Class Loading', title: 'Class Loading & Approvals', icon: <Assignment />, path: '/assignments' },
    { text: 'Master Schedule', title: 'Master Class Schedule', icon: <CalendarMonth />, path: '/schedule' },
    { text: 'Rooms', title: 'Room Utilization', icon: <MeetingRoom />, path: '/rooms' },
    { text: 'Reports', title: 'Reports & Compliance', icon: <Assessment />, path: '/reports' },
    ...(user?.role === 'Admin'
      ? [{ text: 'Users', title: 'User Management', icon: <ManageAccounts />, path: '/users' }]
      : []),
  ];

  const activeItem =
    menuItems.find((item) => item.path === location.pathname) || menuItems[0];

  const userDisplayName = user?.name || user?.email || 'User';
  const userInitials = userDisplayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U';

  const renderNavList = (isCollapsed: boolean, onItemClick?: () => void) => (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Toolbar
        sx={{
          px: isCollapsed ? 1.5 : 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: isCollapsed ? 'center' : 'space-between',
          minHeight: 64,
        }}
      >
        {!isCollapsed && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Box
              sx={{
                width: 32,
                height: 32,
                borderRadius: 2,
                bgcolor: 'primary.main',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: '0.9rem',
                boxShadow: '0 2px 6px rgba(139, 0, 0, 0.28)',
              }}
            >
              FL
            </Box>
            <Box>
              <Typography variant="subtitle1" fontWeight={700} lineHeight={1.1} noWrap>
                Faculty Load
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap>
                PUP ITECH
              </Typography>
            </Box>
          </Box>
        )}
        <Tooltip title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} placement="right">
          <IconButton
            size="small"
            onClick={() => setDesktopCollapsed((prev) => !prev)}
            sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
          >
            {isCollapsed ? <ChevronRight fontSize="small" /> : <ChevronLeft fontSize="small" />}
          </IconButton>
        </Tooltip>
      </Toolbar>
      <Divider />
      <List sx={{ py: 1.5, flexGrow: 1 }}>
        {menuItems.map((item) => {
          const isActive = location.pathname === item.path;
          const button = (
            <ListItemButton
              selected={isActive}
              onClick={() => {
                navigate(item.path);
                onItemClick?.();
              }}
              sx={{
                justifyContent: isCollapsed ? 'center' : 'flex-start',
                px: isCollapsed ? 1.5 : 2,
                py: 1.1,
                '&.Mui-selected': {
                  backgroundColor: 'rgba(139, 0, 0, 0.09)',
                  color: 'primary.main',
                  '&:hover': {
                    backgroundColor: 'rgba(139, 0, 0, 0.13)',
                  },
                },
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: isCollapsed ? 0 : 38,
                  color: isActive ? 'primary.main' : 'text.secondary',
                  justifyContent: 'center',
                }}
              >
                {item.icon}
              </ListItemIcon>
              {!isCollapsed && (
                <ListItemText
                  primary={item.text}
                  primaryTypographyProps={{
                    fontSize: '0.9rem',
                    fontWeight: isActive ? 600 : 500,
                  }}
                />
              )}
            </ListItemButton>
          );

          return (
            <ListItem key={item.text} disablePadding>
              {isCollapsed ? (
                <Tooltip title={item.text} placement="right" arrow>
                  {button}
                </Tooltip>
              ) : (
                button
              )}
            </ListItem>
          );
        })}
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { sm: `calc(100% - ${currentDrawerWidth}px)` },
          ml: { sm: `${currentDrawerWidth}px` },
          bgcolor: 'rgba(255, 255, 255, 0.9)',
          backdropFilter: 'blur(8px)',
          color: 'text.primary',
          borderBottom: '1px solid rgba(15, 23, 42, 0.08)',
          transition: 'width 0.2s ease, margin-left 0.2s ease',
        }}
      >
        <Toolbar sx={{ minHeight: 64 }}>
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 2, display: { sm: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="h6" noWrap component="div" fontWeight={700}>
              {activeItem.title}
            </Typography>
          </Box>
          <Tooltip title="Default Semester & Academic Year applied across all pages">
            <Box
              sx={{
                display: { xs: 'none', sm: 'flex' },
                alignItems: 'center',
                gap: 1,
                mr: 2,
                px: 1.25,
                py: 0.5,
                borderRadius: 2.5,
                bgcolor: 'rgba(15, 23, 42, 0.03)',
                border: '1px solid rgba(15, 23, 42, 0.08)',
              }}
            >
              <Typography variant="caption" color="text.secondary" fontWeight={600} noWrap>
                Active Term:
              </Typography>
              <FormControl size="small" variant="standard">
                <Select
                  disableUnderline
                  value={term.semester}
                  onChange={(e) => setTerm({ ...term, semester: e.target.value })}
                  sx={{ fontSize: '0.8rem', fontWeight: 600 }}
                >
                  <MuiMenuItem value="First">1st Sem</MuiMenuItem>
                  <MuiMenuItem value="Second">2nd Sem</MuiMenuItem>
                  <MuiMenuItem value="Summer">Summer</MuiMenuItem>
                </Select>
              </FormControl>
              <Typography variant="caption" color="text.secondary">•</Typography>
              <FormControl size="small" variant="standard">
                <Select
                  disableUnderline
                  value={term.academicYear}
                  onChange={(e) => setTerm({ ...term, academicYear: e.target.value })}
                  sx={{ fontSize: '0.8rem', fontWeight: 600 }}
                >
                  <MuiMenuItem value="2024-2025">2024-2025</MuiMenuItem>
                  <MuiMenuItem value="2025-2026">2025-2026</MuiMenuItem>
                  <MuiMenuItem value="2026-2027">2026-2027</MuiMenuItem>
                  <MuiMenuItem value="2027-2028">2027-2028</MuiMenuItem>
                </Select>
              </FormControl>
            </Box>
          </Tooltip>
          <Box
            onClick={handleProfileMenuOpen}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.25,
              px: 1.25,
              py: 0.5,
              borderRadius: 3,
              cursor: 'pointer',
              transition: 'background-color 0.16s ease',
              '&:hover': {
                bgcolor: 'rgba(15, 23, 42, 0.05)',
              },
            }}
          >
            <Avatar
              sx={{
                width: 32,
                height: 32,
                bgcolor: 'primary.main',
                fontSize: '0.8rem',
                fontWeight: 700,
              }}
            >
              {userInitials}
            </Avatar>
            <Box sx={{ display: { xs: 'none', md: 'block' }, textAlign: 'left' }}>
              <Typography variant="body2" fontWeight={600} lineHeight={1.2}>
                {userDisplayName}
              </Typography>
              {user?.role && (
                <Typography variant="caption" color="text.secondary" lineHeight={1}>
                  {user.role}
                  {user.department ? ` • ${user.department}` : ''}
                </Typography>
              )}
            </Box>
          </Box>
          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={handleProfileMenuClose}
            PaperProps={{
              sx: {
                mt: 1,
                minWidth: 180,
                borderRadius: 2.5,
                boxShadow: '0 10px 30px rgba(15, 23, 42, 0.12)',
              },
            }}
          >
            <Box sx={{ px: 2, py: 1 }}>
              <Typography variant="subtitle2" fontWeight={600}>
                {userDisplayName}
              </Typography>
              {user?.role && (
                <Chip label={user.role} size="small" color="primary" variant="outlined" sx={{ mt: 0.5 }} />
              )}
            </Box>
            <Divider />
            <MenuItem onClick={handleLogout} sx={{ color: 'error.main', mt: 0.5 }}>
              <ListItemIcon sx={{ color: 'error.main' }}>
                <Logout fontSize="small" />
              </ListItemIcon>
              Logout
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>
      <Box
        component="nav"
        sx={{
          width: { sm: currentDrawerWidth },
          flexShrink: { sm: 0 },
          transition: 'width 0.2s ease',
        }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{
            keepMounted: true,
          }}
          sx={{
            display: { xs: 'block', sm: 'none' },
            '& .MuiDrawer-paper': {
              boxSizing: 'border-box',
              width: expandedDrawerWidth,
            },
          }}
        >
          {renderNavList(false, () => setMobileOpen(false))}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', sm: 'block' },
            '& .MuiDrawer-paper': {
              boxSizing: 'border-box',
              width: currentDrawerWidth,
              borderRight: '1px solid rgba(15, 23, 42, 0.08)',
              transition: 'width 0.2s ease',
              overflowX: 'hidden',
            },
          }}
          open
        >
          {renderNavList(desktopCollapsed)}
        </Drawer>
      </Box>
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: { xs: 2, sm: 3 },
          width: { sm: `calc(100% - ${currentDrawerWidth}px)` },
          transition: 'width 0.2s ease',
        }}
      >
        <Toolbar />
        {children}
      </Box>
    </Box>
  );
};

export default Layout;
