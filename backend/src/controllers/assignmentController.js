const crypto = require('crypto');
const { Assignment, Asset, User, Notification } = require('../models');
const { sendMail } = require('../utils/mailer');
const { logAction } = require('../middleware/audit');

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

function validDateOnly(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function calculateHireDays(startDate, returnDate) {
  const start = Date.parse(`${startDate}T00:00:00.000Z`);
  const end = Date.parse(`${returnDate}T00:00:00.000Z`);
  return Math.max(1, Math.round((end - start) / 86400000) + 1);
}

function formatDate(value) {
  if (!value) return 'Not specified';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}

async function createAssignment(req, res, next) {
  try {
    const {
      assetId, assignedToUserId, externalAssigneeName, externalAssigneeEmail,
      externalAssigneePhone, startDate, expectedReturnDate, purpose, notes,
      hireFeeUnitPrice, hireFeeAmount: legacyHireFeeAmount,
    } = req.body;

    if (!assetId) return res.status(400).json({ error: 'assetId is required' });
    if (!assignedToUserId && !externalAssigneeName) {
      return res.status(400).json({ error: 'Provide either assignedToUserId (staff) or externalAssigneeName (outsider)' });
    }

    const hasDailyRate = hireFeeUnitPrice !== undefined && hireFeeUnitPrice !== null && hireFeeUnitPrice !== '';
    let calculatedDays = null;
    let calculatedTotal = legacyHireFeeAmount ? Number(legacyHireFeeAmount) : null;
    let dailyRate = null;

    if (hasDailyRate) {
      dailyRate = Number(hireFeeUnitPrice);
      if (!Number.isFinite(dailyRate) || dailyRate <= 0) {
        return res.status(400).json({ error: 'Daily hire rate must be greater than zero.' });
      }
      if (!validDateOnly(startDate) || !validDateOnly(expectedReturnDate)) {
        return res.status(400).json({ error: 'A valid hire start date and expected return date are required.' });
      }
      if (expectedReturnDate < startDate) {
        return res.status(400).json({ error: 'Expected return date cannot be earlier than the hire start date.' });
      }
      calculatedDays = calculateHireDays(startDate, expectedReturnDate);
      calculatedTotal = Math.round((dailyRate * calculatedDays + Number.EPSILON) * 100) / 100;
    }

    if (calculatedTotal !== null && (!Number.isFinite(calculatedTotal) || calculatedTotal <= 0)) {
      return res.status(400).json({ error: 'Hire total must be greater than zero.' });
    }

    const asset = await Asset.findByPk(assetId);
    if (!asset || asset.companyId !== req.companyId) return res.status(404).json({ error: 'Asset not found' });
    if (asset.status === 'assigned') return res.status(409).json({ error: 'This asset is already assigned. Return it first.' });
    if (asset.status === 'disposed') return res.status(409).json({ error: 'This asset has been disposed and cannot be assigned.' });

    const assignment = await Assignment.create({
      companyId: req.companyId,
      assetId,
      assignedToUserId: assignedToUserId || null,
      externalAssigneeName: externalAssigneeName || null,
      externalAssigneeEmail: externalAssigneeEmail || null,
      externalAssigneePhone: externalAssigneePhone || null,
      assignedByUserId: req.user.id,
      startDate: startDate || null,
      expectedReturnDate: expectedReturnDate || null,
      purpose,
      notes,
      hireFeeUnitPrice: dailyRate,
      hireFeeDays: calculatedDays,
      hireFeeAmount: calculatedTotal,
      hireFeeCurrency: calculatedTotal !== null ? 'USD' : null,
      returnConfirmationToken: crypto.randomBytes(16).toString('hex'),
    });

    asset.status = 'assigned';
    await asset.save();

    let recipientEmail = externalAssigneeEmail;
    let recipientName = externalAssigneeName;
    let recipientPhone = externalAssigneePhone;
    if (assignedToUserId) {
      const staffUser = await User.findByPk(assignedToUserId);
      if (staffUser) { recipientEmail = staffUser.email; recipientName = `${staffUser.firstName} ${staffUser.lastName}`.trim(); recipientPhone = staffUser.phone; }
    }

    const companyAdmins = await User.findAll({ where: { companyId: req.companyId, role: 'company_admin', isActive: true } });
    const borrowerName = recipientName || externalAssigneeName || 'Borrower';
    const isPaidHire = calculatedTotal !== null;
    const hireRows = isPaidHire ? `
      <tr><td style="padding:10px 0;color:#64748b">Daily hire rate</td><td style="padding:10px 0;text-align:right;font-weight:600">USD ${Number(dailyRate ?? (calculatedDays ? calculatedTotal / calculatedDays : calculatedTotal)).toFixed(2)}</td></tr>
      <tr><td style="padding:10px 0;color:#64748b">Billable period</td><td style="padding:10px 0;text-align:right;font-weight:600">${calculatedDays ?? 'As agreed'} ${(calculatedDays ?? 0) === 1 ? 'day' : 'days'}</td></tr>
      <tr><td style="padding:10px 0;color:#64748b">Hire start date</td><td style="padding:10px 0;text-align:right;font-weight:600">${escapeHtml(formatDate(startDate))}</td></tr>
      <tr><td style="padding:10px 0;color:#64748b">Expected return date</td><td style="padding:10px 0;text-align:right;font-weight:600">${escapeHtml(formatDate(expectedReturnDate))}</td></tr>
      <tr><td style="padding:12px 0;color:#0f172a;font-weight:700;border-top:1px solid #e2e8f0">Total hire charge</td><td style="padding:12px 0;text-align:right;font-size:20px;font-weight:800;border-top:1px solid #e2e8f0">USD ${Number(calculatedTotal).toFixed(2)}</td></tr>
      <tr><td style="padding:10px 0;color:#64748b">Payment status</td><td style="padding:10px 0;text-align:right;font-weight:700;color:#b45309">Payment pending</td></tr>` : '';
    const commonDetails = `
      <table role="presentation" style="width:100%;border-collapse:collapse;margin:18px 0">
        <tr><td style="padding:10px 0;color:#64748b">Asset</td><td style="padding:10px 0;text-align:right;font-weight:600">${escapeHtml(asset.name)}</td></tr>
        <tr><td style="padding:10px 0;color:#64748b">Asset tag</td><td style="padding:10px 0;text-align:right;font-weight:600">${escapeHtml(asset.assetTag)}</td></tr>
        <tr><td style="padding:10px 0;color:#64748b">Assignment reference</td><td style="padding:10px 0;text-align:right;font-weight:600">${escapeHtml(assignment.id)}</td></tr>
        <tr><td style="padding:10px 0;color:#64748b">Borrower</td><td style="padding:10px 0;text-align:right;font-weight:600">${escapeHtml(borrowerName)}</td></tr>
        ${recipientEmail ? `<tr><td style="padding:10px 0;color:#64748b">Borrower email</td><td style="padding:10px 0;text-align:right;font-weight:600">${escapeHtml(recipientEmail)}</td></tr>` : ''}
        ${recipientPhone ? `<tr><td style="padding:10px 0;color:#64748b">Borrower phone</td><td style="padding:10px 0;text-align:right;font-weight:600">${escapeHtml(recipientPhone)}</td></tr>` : ''}
        <tr><td style="padding:10px 0;color:#64748b">Assignment start</td><td style="padding:10px 0;text-align:right;font-weight:600">${escapeHtml(formatDate(startDate))}</td></tr>
        <tr><td style="padding:10px 0;color:#64748b">Expected return</td><td style="padding:10px 0;text-align:right;font-weight:600">${escapeHtml(formatDate(expectedReturnDate))}</td></tr>
        ${hireRows}
      </table>
      ${purpose ? `<p style="margin:12px 0"><strong>Purpose:</strong> ${escapeHtml(purpose)}</p>` : ''}
      ${notes ? `<p style="margin:12px 0"><strong>Additional notes:</strong> ${escapeHtml(notes)}</p>` : ''}
    `;
    const emailShell = (heading, intro, footer) => `
      <div style="font-family:Arial,sans-serif;color:#172033;line-height:1.6;max-width:640px;margin:0 auto;padding:24px">
        <div style="background:#183b70;color:#fff;padding:22px 24px;border-radius:12px 12px 0 0"><div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#bfdbfe">TraceHub Inventory</div><h2 style="margin:8px 0 0;font-size:22px">${heading}</h2></div>
        <div style="border:1px solid #dbe4f0;border-top:0;padding:24px;border-radius:0 0 12px 12px"><p>${intro}</p>${commonDetails}<p style="font-size:13px;color:#64748b">${footer}</p></div>
      </div>`;

    const emailJobs = [];
    if (recipientEmail) {
      emailJobs.push(sendMail({
        to: recipientEmail,
        subject: `${isPaidHire ? 'Hire confirmation' : 'Asset assignment confirmation'}: ${asset.name}`,
        html: emailShell(isPaidHire ? 'Hire confirmation' : 'Asset assignment confirmation', `Hello ${escapeHtml(borrowerName)}, this email confirms the asset handover recorded for you. Please review the details below and keep this email for your records.`, isPaidHire ? 'Please ensure payment is completed as agreed and return the asset by the expected return date. Contact the company promptly if you need to discuss a change.' : 'Please take care of the asset and return it by the expected return date. Contact the company if the dates or details need correction.'),
      }));
    }
    for (const admin of companyAdmins) {
      if (!admin.email || admin.email.toLowerCase() === String(recipientEmail || '').toLowerCase()) continue;
      emailJobs.push(sendMail({
        to: admin.email,
        subject: `New ${isPaidHire ? 'paid hire' : 'asset assignment'} recorded: ${asset.name}`,
        html: emailShell('New assignment recorded', `A new assignment has been created by ${escapeHtml(req.user.firstName || 'a company user')}. This is the company copy for monitoring and records.`, isPaidHire ? 'Please follow up on payment status and ensure the asset is checked back in after the hire period.' : 'Please monitor the expected return date and ensure the asset is checked back in.'),
      }));
    }
    const emailResults = await Promise.allSettled(emailJobs);
    emailResults.forEach((result) => { if (result.status === 'rejected') console.error('[assignment email]', result.reason?.message || result.reason); });

    if (assignedToUserId) {
      await Notification.create({
        companyId: req.companyId, userId: assignedToUserId, type: 'assignment_created', channel: 'in_app',
        title: 'Asset assigned to you', body: `${asset.name} (${asset.assetTag}) has been assigned to you.`,
        meta: { assetId, assignmentId: assignment.id, startDate: startDate || null, expectedReturnDate: expectedReturnDate || null, hireFeeAmount: calculatedTotal, hireFeeDays: calculatedDays },
      });
    }

    await logAction(req, { action: 'assignment.create', entityType: 'Assignment', entityId: assignment.id, after: assignment.toJSON() });

    res.status(201).json({ assignment, message: 'Assignment created successfully' });
  } catch (err) { next(err); }
}

async function listAssignments(req, res, next) {
  try {
    const { status, assetId, assignedToUserId } = req.query;
    const where = { companyId: req.companyId };
    if (status) where.status = status;
    if (assetId) where.assetId = assetId;
    if (assignedToUserId) where.assignedToUserId = assignedToUserId;

    const assignments = await Assignment.findAll({
      where,
      include: [
        { model: Asset },
        { model: User, as: 'assignee', attributes: ['id', 'firstName', 'lastName', 'email', 'phone'] },
        { model: User, as: 'assigner', attributes: ['id', 'firstName', 'lastName'] },
      ],
      order: [['createdAt', 'DESC']],
    });
    res.json({ assignments });
  } catch (err) { next(err); }
}

async function returnAsset(req, res, next) {
  try {
    const assignment = await Assignment.findByPk(req.params.id);
    if (!assignment || assignment.companyId !== req.companyId) return res.status(404).json({ error: 'Assignment not found' });
    if (assignment.status === 'returned') return res.status(409).json({ error: 'This assignment has already been marked returned.' });

    assignment.status = 'returned';
    assignment.returnedAt = new Date();
    if (req.body.notes) assignment.notes = `${assignment.notes || ''}\nReturn notes: ${req.body.notes}`;
    await assignment.save();

    const asset = await Asset.findByPk(assignment.assetId);
    if (asset) { asset.status = 'available'; await asset.save(); }

    await logAction(req, { action: 'assignment.return', entityType: 'Assignment', entityId: assignment.id });

    res.json({ assignment, message: 'Asset marked as returned' });
  } catch (err) { next(err); }
}

/** Public link the borrower can click to confirm they've returned the asset (per handover notes) */
async function confirmReturnPublic(req, res, next) {
  try {
    const assignment = await Assignment.findOne({ where: { returnConfirmationToken: req.params.token } });
    if (!assignment) return res.status(404).json({ error: 'Invalid or expired confirmation link.' });
    if (assignment.returnConfirmedAt) return res.json({ message: 'Return already confirmed. Thank you.' });
    assignment.returnConfirmedAt = new Date();
    await assignment.save();
    res.json({ message: 'Thank you - your return has been confirmed. The company admin will finalize the asset check-in.' });
  } catch (err) { next(err); }
}

/** Mark a hire fee as paid/unpaid - sends a confirmation email to the hirer when marked paid */
async function updateHirePayment(req, res, next) {
  try {
    const assignment = await Assignment.findByPk(req.params.id, { include: [Asset] });
    if (!assignment || assignment.companyId !== req.companyId) return res.status(404).json({ error: 'Assignment not found' });
    if (!assignment.hireFeeAmount) return res.status(400).json({ error: 'This assignment has no hire fee recorded.' });

    const { paid } = req.body;
    assignment.hireFeePaid = !!paid;
    assignment.hireFeePaidAt = paid ? new Date() : null;
    await assignment.save();

    const recipientEmail = assignment.externalAssigneeEmail
      || (assignment.assignedToUserId ? (await User.findByPk(assignment.assignedToUserId))?.email : null);

    if (paid && recipientEmail) {
      await sendMail({
        to: recipientEmail,
        subject: `Payment confirmed: ${assignment.Asset?.name}`,
        html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#172033"><h2>Hire payment confirmed</h2><p>Thank you. We have recorded your payment for <strong>${escapeHtml(assignment.Asset?.name)}</strong>.</p><p>Asset tag: <strong>${escapeHtml(assignment.Asset?.assetTag)}</strong></p>${assignment.hireFeeUnitPrice ? `<p>Daily rate: <strong>USD ${Number(assignment.hireFeeUnitPrice).toFixed(2)}</strong></p>` : ''}${assignment.hireFeeDays ? `<p>Billable days: <strong>${assignment.hireFeeDays}</strong></p>` : ''}<p>Hire period: <strong>${escapeHtml(formatDate(assignment.startDate))}</strong> to <strong>${escapeHtml(formatDate(assignment.expectedReturnDate))}</strong></p><p>Total paid: <strong>${assignment.hireFeeCurrency} ${Number(assignment.hireFeeAmount).toFixed(2)}</strong></p><p>Payment status: <strong>Paid</strong></p></div>`,
      }).catch(() => {});
    }

    await logAction(req, { action: 'assignment.hire_payment_update', entityType: 'Assignment', entityId: assignment.id, after: { hireFeePaid: assignment.hireFeePaid } });

    res.json({ assignment, message: paid ? 'Marked as paid' : 'Marked as unpaid' });
  } catch (err) { next(err); }
}

module.exports = { createAssignment, listAssignments, returnAsset, confirmReturnPublic, updateHirePayment };
