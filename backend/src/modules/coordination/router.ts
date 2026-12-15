import { Router } from 'express'
import { requirePermission } from '../../middleware/auth'
import { listDevelopment, listMaintenance } from './service'

export const coordinationRouter = Router()

coordinationRouter.get('/development', requirePermission('project:coordinate'), async (req, res) => {
  const list = await listDevelopment(req.auth!, req)
  res.json({ code: 'OK', message: 'ok', data: list })
})

coordinationRouter.get('/maintenance', requirePermission('project:coordinate'), async (req, res) => {
  const list = await listMaintenance(req.auth!, req)
  res.json({ code: 'OK', message: 'ok', data: list })
})
