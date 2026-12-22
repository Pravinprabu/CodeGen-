import { Router } from 'express';
import { isValidObjectId, validatePersonPayload } from '../utils/validators.js';

export function createPeopleRouter({ personModel, expenseModel }) {
  const router = Router();

  // GET /api/people - list all people
  router.get('/', async (req, res) => {
    const people = await personModel.find().sort({ createdAt: 1 });
    res.status(200).json(people);
  });

  // POST /api/people - add a person (reject duplicates)
  router.post('/', async (req, res) => {
    const validation = validatePersonPayload(req.body);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const existing = await personModel.findOne({ nameKey: validation.data.nameKey });
    if (existing) {
      return res.status(400).json({
        error: `"${validation.data.name}" is already in the group.`,
      });
    }

    const created = await personModel.create(validation.data);
    return res.status(201).json(created);
  });

  // DELETE /api/people/:id - remove a person and their expenses
  router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid person ID format.' });
    }

    const person = await personModel.findById(id);
    if (!person) {
      return res.status(404).json({ error: 'Person not found.' });
    }

    // Remove all expenses paid by this person.
    const deleteResult = await expenseModel.deleteMany({ paidBy: person.name });
    let deletedExpensesCount = deleteResult?.deletedCount ?? 0;

    // Remove this person from remaining expenses' custom splitAmong lists.
    await expenseModel.updateMany(
      { splitAmong: person.name },
      { $pull: { splitAmong: person.name } },
    );

    // Clean up any remaining expense left with zero participants after the pull.
    const emptySplitResult = await expenseModel.deleteMany({
      splitAmong: { $size: 0 },
    });
    deletedExpensesCount += emptySplitResult?.deletedCount ?? 0;

    await personModel.findByIdAndDelete(id);

    return res.status(200).json({
      message:
        deletedExpensesCount > 0
          ? `Removed ${person.name} and ${deletedExpensesCount} associated ${deletedExpensesCount === 1 ? 'expense' : 'expenses'}.`
          : `Removed ${person.name}.`,
      deletedPerson: person,
      deletedExpensesCount,
    });
  });

  return router;
}
