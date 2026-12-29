import { Router } from 'express';
import { isValidObjectId, validateGroupPayload } from '../utils/validators.js';
import { createGroupExpensesRouter } from './expenses.js';

export function createGroupsRouter({ groupModel, expenseModel }) {
  const router = Router();

  // GET /api/groups - list only the logged-in user's groups
  router.get('/', async (req, res) => {
    const groups = await groupModel
      .find({ owner: req.user._id })
      .sort({ createdAt: -1 });

    // Attach expenseCount and totalSpent cleanly via a single query/aggregate.
    const groupIds = groups.map((g) => g._id);
    const statsByGroup = new Map();

    if (groupIds.length > 0 && typeof expenseModel.aggregate === 'function') {
      const stats = await expenseModel.aggregate([
        { $match: { group: { $in: groupIds } } },
        {
          $group: {
            _id: '$group',
            expenseCount: { $sum: 1 },
            totalSpent: { $sum: '$amount' },
          },
        },
      ]);
      for (const row of stats) {
        statsByGroup.set(String(row._id), {
          expenseCount: row.expenseCount,
          totalSpent: Math.round((row.totalSpent || 0) * 100) / 100,
        });
      }
    }

    const enriched = groups.map((group) => {
      const plain = typeof group.toJSON === 'function' ? group.toJSON() : { ...group };
      const stat = statsByGroup.get(String(plain._id)) ?? {
        expenseCount: 0,
        totalSpent: 0,
      };
      return { ...plain, ...stat };
    });

    return res.status(200).json(enriched);
  });

  // POST /api/groups - create a group belonging to the logged-in user
  router.post('/', async (req, res) => {
    const validation = validateGroupPayload(req.body, { partial: false });
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const created = await groupModel.create({
      ...validation.data,
      owner: req.user._id,
    });
    const plain = typeof created.toJSON === 'function' ? created.toJSON() : { ...created };

    return res.status(201).json({
      ...plain,
      expenseCount: 0,
      totalSpent: 0,
    });
  });

  // PUT /api/groups/:id - rename a group, change theme, or add/update members (stretch goal)
  router.put('/:id', async (req, res) => {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid group ID format.' });
    }

    const group = await groupModel.findOne({ _id: id, owner: req.user._id });
    if (!group) {
      return res.status(404).json({ error: 'Group not found.' });
    }

    const validation = validateGroupPayload(req.body, { partial: true });
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    // Prevent removing members who are referenced by existing expenses inside this group.
    if (validation.data.members) {
      const nextLower = new Set(validation.data.members.map((m) => m.toLowerCase()));
      const removedMembers = group.members.filter((m) => !nextLower.has(m.toLowerCase()));

      if (removedMembers.length > 0) {
        const expenses = await expenseModel.find({ group: group._id });
        for (const removed of removedMembers) {
          const paidExpense = expenses.find((exp) => exp.paidBy === removed);
          if (paidExpense) {
            return res.status(400).json({
              error: `Cannot remove "${removed}" while they have paid expenses ("${paidExpense.description}"). Delete or edit those expenses first.`,
            });
          }
          const soloSplit = expenses.find(
            (exp) =>
              Array.isArray(exp.splitAmong) &&
              exp.splitAmong.length === 1 &&
              exp.splitAmong[0] === removed,
          );
          if (soloSplit) {
            return res.status(400).json({
              error: `Cannot remove "${removed}" because "${soloSplit.description}" is split only for them.`,
            });
          }
        }

        // Remove safely-deleted members from multi-person splitAmong lists.
        for (const removed of removedMembers) {
          await expenseModel.updateMany(
            { group: group._id, splitAmong: removed },
            { $pull: { splitAmong: removed } },
          );
        }
      }
    }

    const updated = await groupModel.findOneAndUpdate(
      { _id: id, owner: req.user._id },
      { $set: validation.data },
      { new: true, runValidators: true },
    );

    const plain = typeof updated.toJSON === 'function' ? updated.toJSON() : { ...updated };
    return res.status(200).json(plain);
  });

  // DELETE /api/groups/:id - delete a group and all its expenses
  router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid group ID format.' });
    }

    const group = await groupModel.findOne({ _id: id, owner: req.user._id });
    if (!group) {
      return res.status(404).json({ error: 'Group not found.' });
    }

    const deleteResult = await expenseModel.deleteMany({ group: group._id });
    const deletedExpensesCount = deleteResult?.deletedCount ?? 0;

    await groupModel.findOneAndDelete({ _id: id, owner: req.user._id });

    return res.status(200).json({
      message:
        deletedExpensesCount > 0
          ? `Deleted "${group.name}" and ${deletedExpensesCount} ${deletedExpensesCount === 1 ? 'expense' : 'expenses'}.`
          : `Deleted "${group.name}".`,
      deletedGroup: group,
      deletedExpensesCount,
    });
  });

  // Nested routes: /api/groups/:id/expenses
  router.use('/:id/expenses', createGroupExpensesRouter({ groupModel, expenseModel }));

  return router;
}
