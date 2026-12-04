import { Response } from 'express';
import bcrypt from 'bcryptjs';
import { AppDataSource } from '../config/database';
import { User } from '../entities/User';
import { AuthRequest } from '../middleware/auth';

const sanitizeUser = (user: User) => ({
  id: user.id,
  email: user.email,
  firstName: user.firstName,
  lastName: user.lastName,
  fullName: `${user.firstName} ${user.lastName}`.trim(),
  role: user.role,
  department: user.department,
  college: user.college,
  managedPrograms: user.managedPrograms || [],
  managedDepartments: user.managedDepartments || [],
  isActive: user.isActive,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

export class UserController {
  private userRepo = AppDataSource.getRepository(User);

  private ensureAdmin(req: AuthRequest, res: Response): boolean {
    if (req.user?.role !== 'Admin') {
      res.status(403).json({ error: 'Admin access required' });
      return false;
    }
    return true;
  }

  getAll = async (req: AuthRequest, res: Response) => {
    if (!this.ensureAdmin(req, res)) return;
    try {
      const users = await this.userRepo.find({
        order: { role: 'ASC', lastName: 'ASC', firstName: 'ASC' },
      });
      res.json(users.map(sanitizeUser));
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch users' });
    }
  };

  create = async (req: AuthRequest, res: Response) => {
    if (!this.ensureAdmin(req, res)) return;
    try {
      const {
        email,
        password,
        firstName,
        lastName,
        role = 'Chair',
        department = '',
        college = 'Institute of Technology',
        managedPrograms = [],
        managedDepartments = [],
        isActive = true,
      } = req.body;

      if (!email || !password || !firstName || !lastName) {
        return res.status(400).json({
          error: 'First name, last name, email, and password are required.',
        });
      }

      const normalizedEmail = String(email).trim().toLowerCase();
      const existing = await this.userRepo.findOne({ where: { email: normalizedEmail } });
      if (existing) {
        return res.status(400).json({ error: `Email "${normalizedEmail}" is already registered.` });
      }

      const hashedPassword = await bcrypt.hash(String(password), 10);
      const user = this.userRepo.create({
        email: normalizedEmail,
        password: hashedPassword,
        firstName: String(firstName).trim(),
        lastName: String(lastName).trim(),
        role,
        department: String(department || '').trim() || undefined,
        college: String(college || 'Institute of Technology').trim(),
        managedPrograms: Array.isArray(managedPrograms) ? managedPrograms : [],
        managedDepartments: Array.isArray(managedDepartments) ? managedDepartments : [],
        isActive: Boolean(isActive),
      });

      const saved = await this.userRepo.save(user);
      res.status(201).json(sanitizeUser(saved));
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to create user' });
    }
  };

  update = async (req: AuthRequest, res: Response) => {
    if (!this.ensureAdmin(req, res)) return;
    try {
      const user = await this.userRepo.findOne({ where: { id: req.params.id } });
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const {
        email,
        password,
        firstName,
        lastName,
        role,
        department,
        college,
        managedPrograms,
        managedDepartments,
        isActive,
      } = req.body;

      if (email && String(email).trim().toLowerCase() !== user.email) {
        const normalizedEmail = String(email).trim().toLowerCase();
        const duplicate = await this.userRepo.findOne({ where: { email: normalizedEmail } });
        if (duplicate && duplicate.id !== user.id) {
          return res.status(400).json({ error: `Email "${normalizedEmail}" is already in use.` });
        }
        user.email = normalizedEmail;
      }

      if (password && String(password).trim().length > 0) {
        user.password = await bcrypt.hash(String(password), 10);
      }
      if (firstName !== undefined) user.firstName = String(firstName).trim();
      if (lastName !== undefined) user.lastName = String(lastName).trim();
      if (role !== undefined) user.role = role;
      if (department !== undefined) user.department = String(department || '').trim();
      if (college !== undefined) user.college = String(college || '').trim();
      if (managedPrograms !== undefined) {
        user.managedPrograms = Array.isArray(managedPrograms) ? managedPrograms : [];
      }
      if (managedDepartments !== undefined) {
        user.managedDepartments = Array.isArray(managedDepartments) ? managedDepartments : [];
      }
      if (isActive !== undefined) {
        if (user.id === req.user?.id && !isActive) {
          return res.status(400).json({ error: 'You cannot deactivate your own account.' });
        }
        user.isActive = Boolean(isActive);
      }

      const saved = await this.userRepo.save(user);
      res.json(sanitizeUser(saved));
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to update user' });
    }
  };

  remove = async (req: AuthRequest, res: Response) => {
    if (!this.ensureAdmin(req, res)) return;
    try {
      if (req.params.id === req.user?.id) {
        return res.status(400).json({ error: 'You cannot delete your own account.' });
      }
      const user = await this.userRepo.findOne({ where: { id: req.params.id } });
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      await this.userRepo.remove(user);
      res.json({ message: 'User deleted successfully' });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Failed to delete user' });
    }
  };
}
