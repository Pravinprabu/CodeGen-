import { Router } from 'express';
import { isValidObjectId, validateExpensePayload } from '../utils/validators.js';

export function createExpensesRouter({ personModel, expenseModel }) {
  const router = Router();

  // GET /api/expenses - list all expenses, newest first
  router.get('/', async (req, res) => {
    const expenses = await expenseModel.find().sort({ date: -1, createdAt: -1 });
    res.status(200).json(expenses);
  });

  // POST /api/expenses - add an expense
  router.post('/', async (req, res) => {
    const people = await personModel.find().sort({ createdAt: 1 });
    const peopleNames = people.map((p) => p.name);

    const validation = validateExpensePayload(req.body, peopleNames, { partial: false });
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const created = await expenseModel.create(validation.data);
    return res.status(201).json(created);
  });

  // PUT /api/expenses/:id - edit an expense
  router.put('/:id', async (req, res) => {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid expense ID format.' });
    }

    const existing = await expenseModel.findById(id);
    if (!existing) {
      return res.status(404).json({ error: 'Expense not found.' });
    }

    const people = await personModel.find().sort({ createdAt: 1 });
    const peopleNames = people.map((p) => p.name);

    const validation = validateExpensePayload(req.body, peopleNames, { partial: true });
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const updated = await expenseModel.findByIdAndUpdate(
      id,
      { $set: validation.data },
      { new: true, runValidators: true },
    );

    return res.status(200).json(updated);
  });

  // DELETE /api/expenses/:id - delete an expense
  router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid expense ID format.' });
    }

    const deleted = await expenseModel.findByIdAndDelete(id);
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
