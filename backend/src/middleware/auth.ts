import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AppDataSource } from '../config/database';
import { User } from '../entities/User';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
    department?: string | null;
    managedPrograms?: string[];
    managedDepartments?: string[];
  };
}

export const authMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret-key') as any;
    const userRepo = AppDataSource.getRepository(User);
    userRepo.findOne({ where: { id: decoded.id, isActive: true } })
      .then((user) => {
        if (!user) {
          return res.status(401).json({ error: 'Invalid token' });
        }

        req.user = {
          id: user.id,
          email: user.email,
          role: user.role,
          department: user.department,
          managedPrograms: user.managedPrograms || [],
          managedDepartments: user.managedDepartments || [],
        };
        next();
      })
      .catch((error) => {
        console.log('Auth lookup error:', error);
        return res.status(401).json({ error: 'Invalid token' });
      });
  } catch (error: any) {
    // Log error details for debugging (but don't expose sensitive info to client)
    if (error.name === 'TokenExpiredError') {
      console.log('Token expired for request:', req.path);
    } else if (error.name === 'JsonWebTokenError') {
      console.log('Invalid token signature for request:', req.path);
    } else {
      console.log('Token verification error:', error.message);
    }
    return res.status(401).json({ error: 'Invalid token' });
  }
};