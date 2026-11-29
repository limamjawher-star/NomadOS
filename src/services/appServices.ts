import {baseVersion} from './syncPolicy';
import { db } from '../lib/db';
import { v4 as uuidv4 } from 'uuid';
import { TripDestination, NomadExpense, SchengenStay, NomadIncomeStream, NomadFinancialGoal, TaxPresence } from '../types';

export class AppServices {
  // TRIPS
  static async addTrip(userId: string, trip: TripDestination) {
    await db.trips.put({
      id: uuidv4(),
      user_id: userId,
      city: trip.city,
      country: trip.country,
      country_code: trip.countryCode,
      arrival_date: trip.arrivalDate,
      departure_date: trip.departureDate,
      accommodation_status: trip.accommodationStatus,
      housing_cost_usd: trip.housingCostUSD,
      visa_type: trip.visaType,
      timezone: trip.timezone,
      cover_url: trip.coverUrl,
      notes: trip.notes,
      sync_status: 'pending_insert',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      deleted_at: null
    });
  }

  static async deleteTrip(userId: string, id: string) {
    await db.transaction('rw',db.trips,async()=>{
      const row=await db.trips.get(id);if(!row||row.user_id!==userId)throw Error('Record not found');
      await db.trips.update(id,{base_updated_at:baseVersion(row),deleted_at:new Date().toISOString(),updated_at:new Date().toISOString(),sync_status:row.sync_status==='pending_insert'?'pending_insert':'pending_delete'});
    });
  }

  // EXPENSES
  static async addExpense(userId: string, exp: NomadExpense) {
    await db.expenses.put({
      id: uuidv4(),
      user_id: userId,
      date: exp.date,
      description: exp.description,
      category: exp.category,
      amount: exp.amount,
      currency: exp.currency,
      amount_usd: exp.amountUSD,
      is_deductible: exp.isDeductible || false,
      notes: exp.notes,
      receipt_url: exp.receiptUrl,
      sync_status: 'pending_insert',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      deleted_at: null
    });
  }

  static async deleteExpense(userId: string, id: string) {
    await db.transaction('rw',db.expenses,async()=>{
      const row=await db.expenses.get(id);if(!row||row.user_id!==userId)throw Error('Record not found');
      await db.expenses.update(id,{base_updated_at:baseVersion(row),deleted_at:new Date().toISOString(),updated_at:new Date().toISOString(),sync_status:row.sync_status==='pending_insert'?'pending_insert':'pending_delete'});
    });
  }

  // SCHENGEN
  static async addSchengenStay(userId: string, stay: SchengenStay) {
    await db.schengenStays.put({
      id: uuidv4(),
      user_id: userId,
      country: stay.country,
      country_code: stay.countryCode,
      entry_date: stay.entryDate,
      exit_date: stay.exitDate,
      notes: stay.notes,
      sync_status: 'pending_insert',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      deleted_at: null
    });
  }

  static async deleteSchengenStay(userId: string, id: string) {
    await db.transaction('rw',db.schengenStays,async()=>{
      const row=await db.schengenStays.get(id);if(!row||row.user_id!==userId)throw Error('Record not found');
      await db.schengenStays.update(id,{base_updated_at:baseVersion(row),deleted_at:new Date().toISOString(),updated_at:new Date().toISOString(),sync_status:row.sync_status==='pending_insert'?'pending_insert':'pending_delete'});
    });
  }

  // INCOMES
  static async addIncome(userId: string, inc: NomadIncomeStream) {
    await db.income.put({
      id: uuidv4(),
      user_id: userId,
      source: inc.source,
      type: inc.type,
      monthly_amount_usd: inc.monthlyAmountUSD,
      currency: inc.currency,
      original_amount: inc.originalAmount,
      client_country: inc.clientCountry,
      taxable: inc.taxable,
      notes: inc.notes,
      sync_status: 'pending_insert',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      deleted_at: null
    });
  }

  static async deleteIncome(userId: string, id: string) {
    await db.transaction('rw',db.income,async()=>{
      const row=await db.income.get(id);if(!row||row.user_id!==userId)throw Error('Record not found');
      await db.income.update(id,{base_updated_at:baseVersion(row),deleted_at:new Date().toISOString(),updated_at:new Date().toISOString(),sync_status:row.sync_status==='pending_insert'?'pending_insert':'pending_delete'});
    });
  }

  // TAX PRESENCE
  static async updateTaxPresence(userId: string, tp: TaxPresence) {
     await db.transaction('rw',db.taxPresence,async()=>{
     const existing = await db.taxPresence.get(tp.id);
     if (existing) {
         if (existing.user_id !== userId) throw new Error('Record not found');
         await db.taxPresence.update(tp.id, {
             base_updated_at:baseVersion(existing),
             days_spent: tp.daysSpent,
             tax_residency_risk: tp.taxResidencyRisk,
             updated_at: new Date().toISOString(),
             sync_status: existing.sync_status === 'pending_insert' ? 'pending_insert' : 'pending_update'
         });
     } else {
         await db.taxPresence.put({
            id: tp.id || uuidv4(),
            user_id: userId,
            country: tp.country,
            country_code: tp.countryCode,
            days_spent: tp.daysSpent,
            year: tp.year,
            max_safe_days: tp.maxSafeDays,
            max_days_allowed: tp.maxDaysAllowed,
            tax_residency_risk: tp.taxResidencyRisk,
            notes: tp.notes,
            sync_status: 'pending_insert',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            deleted_at: null
         });
     }
     });
  }

  // GOALS
  static async addGoal(userId: string, goal: NomadFinancialGoal) {
     await db.goals.put({
        id: uuidv4(),
        user_id: userId,
        title: goal.title,
        target_usd: goal.targetUSD,
        current_usd: goal.currentUSD,
        deadline: goal.deadline,
        category: goal.category,
        image_url: goal.imageUrl,
        sync_status: 'pending_insert',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        deleted_at: null
     });
  }

  static async updateGoal(userId: string, id: string, contribution: number) {
     await db.transaction('rw',db.goals,async()=>{
     const row = await db.goals.get(id);
     if (!row || row.user_id !== userId) throw new Error('Record not found');
     if (row.deleted_at || !Number.isFinite(contribution) || contribution <= 0 || contribution > 100000000) throw Error('Invalid goal contribution');
     const newAmount = Math.min(row.target_usd, Math.round((row.current_usd + contribution)*100)/100);
     await db.goals.update(id, {
         base_updated_at:baseVersion(row),
         current_usd: newAmount,
         updated_at: new Date().toISOString(),
         sync_status: row.sync_status === 'pending_insert' ? 'pending_insert' : 'pending_update'
     });
     });
  }
}
