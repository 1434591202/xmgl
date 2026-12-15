import { Router } from 'express'
import { requireAuth } from '../../middleware/auth'
import { getDashboard } from './service'

export const dashboardRouter = Router()

dashboardRouter.get('/', requireAuth, async (req, res) => {
  const data = await getDashboard(req.auth!)
  res.json({ code: 'OK', message: 'ok', data })
})
