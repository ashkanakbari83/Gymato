// General programs: trainers publish them; athletes get them free or after a confirmed purchase.
// A general program never creates a coaching relationship.
import { FOCUS_AREAS, LEVELS, PAYMENT_KIND, PAYMENT_STATUS, PROGRAM_KIND, PROGRAM_STATUS } from '../constants.js';
import { hasGeneralAccess, isFreeProgram } from '../access.js';
import { uid } from '../format.js';
import { sanitizeMealPlan } from '../mealPlan.js';
import { buildSessions } from '../programs.js';
import { canTransition } from '../transitions.js';
import { byId, fail, nowIso, ok, replaceById } from './shared.js';

const blank = (value) => value === '' || value == null || (typeof value === 'string' && !value.trim());
const intIn = (value, min, max) => !blank(value) && typeof value !== 'boolean' && Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max;

/** True while a buyer is at the payment gateway for this general program: price and deletion are blocked. */
export const hasGeneralPaymentInProgress = (db, programId) =>
  db.payments.some((p) => p.kind === PAYMENT_KIND.GENERAL && p.targetId === programId && p.status === PAYMENT_STATUS.PENDING && p.gatewayRef);

/** Field errors for a general program draft; `publish` adds the fields required for a public listing. */
export function validateGeneralProgram(draft, { publish = false } = {}) {
  const errors = {};
  const title = draft.title?.trim() ?? '';
  if (!title) errors.title = 'required';
  else if (title.length > 100) errors.title = 'too_long';
  if (blank(draft.price)) errors.price = 'required';
  else {
    const price = Number(draft.price);
    if (typeof draft.price === 'boolean' || !Number.isInteger(price) || price < 0) errors.price = 'invalid';
  }
  if (!draft.exercises?.length) errors.exercises = 'required';
  if (!intIn(draft.daysPerWeek, 1, 7)) errors.daysPerWeek = blank(draft.daysPerWeek) ? 'required' : 'invalid';
  if (!intIn(draft.durationWeeks, 1, 52)) errors.durationWeeks = blank(draft.durationWeeks) ? 'required' : 'invalid';
  if (draft.level && !LEVELS.includes(draft.level)) errors.level = 'invalid';
  if (draft.goals && (!Array.isArray(draft.goals) || draft.goals.some((g) => !FOCUS_AREAS.includes(g)))) errors.goals = 'invalid';
  const desc = draft.description?.trim() ?? '';
  if (publish && !desc) errors.description = 'required';
  else if (desc.length > 1000) errors.description = 'too_long';
  if ((draft.notes ?? '').length > 1000) errors.notes = 'too_long';
  if ((draft.safety ?? '').length > 1000) errors.safety = 'too_long';
  return errors;
}

/** Create or update a general program owned by `trainerId`. `status` is the requested publication status. */
export function saveGeneralProgram(db, trainerId, draft, status = PROGRAM_STATUS.DRAFT, now = Date.now()) {
  if (byId(db.users, trainerId)?.role !== 'coach') return fail('forbidden');
  if (!Object.values(PROGRAM_STATUS).includes(status)) return fail('invalid_transition');
  const existing = draft.id ? byId(db.programs, draft.id) : null;
  if (existing && existing.ownerId !== trainerId) return fail('forbidden'); // trainers edit only their own programs

  // Freeze price while an athlete is at the payment gateway for this listing.
  const effectiveDraft = existing && hasGeneralPaymentInProgress(db, existing.id) ? { ...draft, price: existing.price } : draft;
  const errors = validateGeneralProgram(effectiveDraft, { publish: status === PROGRAM_STATUS.PUBLISHED });
  if (Object.keys(errors).length) return fail('validation', errors);

  const exercises = [...effectiveDraft.exercises];
  const program = {
    ...(existing ?? {}),
    id: existing?.id ?? uid(),
    kind: PROGRAM_KIND.GENERAL,
    ownerId: trainerId,
    title: effectiveDraft.title.trim(),
    description: (effectiveDraft.description ?? '').trim(),
    goals: [...new Set(effectiveDraft.goals ?? [])],
    level: effectiveDraft.level ?? LEVELS[0],
    durationWeeks: Number(effectiveDraft.durationWeeks),
    daysPerWeek: Number(effectiveDraft.daysPerWeek),
    price: Number(effectiveDraft.price),
    notes: (effectiveDraft.notes ?? '').trim(),
    safety: (effectiveDraft.safety ?? '').trim(),
    mealPlan: sanitizeMealPlan(effectiveDraft.mealPlan),
    exercises,
    targets: { ...(effectiveDraft.targets ?? {}) },
    sessions: buildSessions(effectiveDraft.sessions ?? existing?.sessions, exercises),
    status,
    createdAt: existing?.createdAt ?? nowIso(now),
    updatedAt: nowIso(now),
  };
  const programs = existing ? replaceById(db.programs, program) : [program, ...db.programs];
  return ok({ ...db, programs }, { program });
}

/** Publish / unpublish. Publishing re-validates the program. Existing buyers keep their access. */
export function setProgramStatus(db, trainerId, programId, status, now = Date.now()) {
  const program = byId(db.programs, programId);
  if (!program || program.ownerId !== trainerId) return fail('forbidden');
  if (!canTransition('program', program.status, status)) return fail('invalid_transition');
  return saveGeneralProgram(db, trainerId, program, status, now);
}

/** Programs people already use (purchases or saved free copies) cannot be deleted; unpublish them instead. */
export function deleteGeneralProgram(db, trainerId, programId) {
  const program = byId(db.programs, programId);
  if (!program || program.ownerId !== trainerId) return fail('forbidden');
  const inUse =
    db.payments.some((p) => p.targetId === programId && (p.status === PAYMENT_STATUS.PAID || (p.status === PAYMENT_STATUS.PENDING && p.gatewayRef))) ||
    db.freeLibrary.some((entry) => entry.programId === programId);
  if (inUse) return fail('has_customers');
  return ok({ ...db, programs: db.programs.filter((p) => p.id !== programId) });
}

/** Add a free, published program to the athlete's library. No payment, no coaching. */
export function claimFreeProgram(db, athleteId, programId, now = Date.now()) {
  const athlete = byId(db.users, athleteId);
  const program = byId(db.programs, programId);
  if (athlete?.role !== 'athlete') return fail('forbidden');
  if (!program || program.status !== PROGRAM_STATUS.PUBLISHED) return fail('not_found');
  if (!isFreeProgram(program)) return fail('payment_required');
  if (!hasGeneralAccess(db, athleteId, program)) return fail('forbidden');
  if (db.freeLibrary.some((e) => e.athleteId === athleteId && e.programId === programId)) return ok(db);
  const entry = { id: uid(), athleteId, programId, addedAt: nowIso(now) };
  return ok({ ...db, freeLibrary: [entry, ...db.freeLibrary] });
}
