import { Router } from 'express';
import { isValidObjectId, validateExpensePayload } from '../utils/validators.js';

export function createGroupExpensesRouter({ groupModel, expenseModel }) {
  const router = Router({ mergeParams: true });

  async function findOwnedGroup(req, res) {
    const groupId = req.params.id;
    if (!isValidObjectId(groupId)) {
      res.status(400).json({ error: 'Invalid group ID format.' });
      return null;
    }

    // Always filter by owner so another user gets 404 (cannot tell group exists).
    const group = await groupModel.findOne({ _id: groupId, owner: req.user._id });
    if (!group) {
      res.status(404).json({ error: 'Group not found.' });
      return null;
    }

    return group;
  }

  // GET /api/groups/:id/expenses - list expenses in a group, newest first
  router.get('/', async (req, res) => {
    const group = await findOwnedGroup(req, res);
    if (!group) return;

    const expenses = await expenseModel
      .find({ group: group._id })
      .sort({ date: -1, createdAt: -1 });
    return res.status(200).json(expenses);
  });

  // POST /api/groups/:id/expenses - add an expense (paidBy must be a group member)
  router.post('/', async (req, res) => {
    const group = await findOwnedGroup(req, res);
    if (!group) return;

    const validation = validateExpensePayload(req.body, group.members, { partial: false });
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const created = await expenseModel.create({
      ...validation.data,
      group: group._id,
    });
    return res.status(201).json(created);
  });

  // PUT /api/groups/:id/expenses/:expenseId - edit an expense inside an owned group
  router.put('/:expenseId', async (req, res) => {
    const group = await findOwnedGroup(req, res);
    if (!group) return;

    const { expenseId } = req.params;
    if (!isValidObjectId(expenseId)) {
      return res.status(400).json({ error: 'Invalid expense ID format.' });
    }

    const existing = await expenseModel.findOne({ _id: expenseId, group: group._id });
    if (!existing) {
      return res.status(404).json({ error: 'Expense not found.' });
    }

    const validation = validateExpensePayload(req.body, group.members, { partial: true });
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const updated = await expenseModel.findOneAndUpdate(
      { _id: expenseId, group: group._id },
      { $set: validation.data },
      { new: true, runValidators: true },
    );
    return res.status(200).json(updated);
  });

  // DELETE /api/groups/:id/expenses/:expenseId - delete an expense inside an owned group
  router.delete('/:expenseId', async (req, res) => {
    const group = await findOwnedGroup(req, res);
    if (!group) return;

    const { expenseId } = req.params;
    if (!isValidObjectId(expenseId)) {
      return res.status(400).json({ error: 'Invalid expense ID format.' });
    }

    const deleted = await expenseModel.findOneAndDelete({
      _id: expenseId,
      group: group._id,
    });
    if (!deleted) {
      return res.status(404).json({ error: 'Expense not found.' });
    }

    return res.status(200).json({
      message: `Deleted "${deleted.description}".`,
      deletedExpense: deleted,
    });
  });

  return router;
}
