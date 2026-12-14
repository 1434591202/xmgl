import { Router } from 'express'
import { notImplemented } from '../../utils/not-implemented'
import { requireAuth } from '../../middleware/auth'

export const authRouter = Router()

authRouter.post('/login', notImplemented)
authRouter.post('/logout', requireAuth, notImplemented)
authRouter.get('/me', requireAuth, notImplemented)
