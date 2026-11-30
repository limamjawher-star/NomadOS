import {DestinationPhoto,findDestinationPhoto} from '../explore/destinationPhotos';
import React, { useState, useRef } from 'react';
import { 
  Plane, 
  FileText, 
  DollarSign, 
  Calculator, 
  Scale, 
  Plus, 
  Calendar, 
  MapPin, Globe, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  Trash2,
  SlidersHorizontal,
  ArrowRightLeft,
  Sparkles,
  ChevronRight,
  ShieldCheck,
  Building,
  Upload,
  ExternalLink,
  X
} from 'lucide-react';
import { 
  NomadState, 
  TripDestination, 
  SchengenStay, 
  TaxPresence, 
  NomadExpense,
  DayItineraryActivity
} from '../../types';
import {convertedAmount} from '../finance/financePlanning';
import { workspaceMetrics,usd } from '../../utils/workspaceMetrics';
import { CompliancePanel } from './CompliancePanel';
import { COUNTRY_OPTIONS,countryCodeFor,localToday,validInterval } from '../../utils/compliance';
import { SCHENGEN_COUNTRIES } from '../../utils/schengenCalculator';
import { MultiStopTripView } from './MultiStopTripView';
import { ManualDayPlanner } from './ManualDayPlanner';
import { CountryFlag } from '../../components/ui/CountryFlag';
import { TripValidationPanel } from '../intelligence/components/TripValidationPanel';
import { validateTrip } from '../intelligence/rules/TripValidator';
import { buildIntelligenceProfile } from '../intelligence/engine/profileBuilder';
import { 
  NOMAD_CURRENCIES, 
  CURRENCY_REGIONS, 
  getCurrency, 
  convertCurrency, 
  formatConvertedAmount 
} from '../../data/currencies';

interface TravelTabProps {
  initialSection?: 'trips'|'visas';
  initialAddTrip?: boolean;
  onOpenReminders:()=>void;
  state: NomadState;
  onAddTrip: (trip: TripDestination) => void | Promise<void>;
  onDeleteTrip: (tripId: string) => void;
  onAddSchengenStay: (stay: SchengenStay) => void | Promise<void>;
  onDeleteSchengenStay: (id: string) => void;
  onAddExpense: (expense: NomadExpense) => void | Promise<void>;
  onDeleteExpense: (id: string) => void;
  onUpdateTaxPresence: (id: string, days: number) => void;
  onOpenPricing: () => void;
}

export const TravelTab: React.FC<TravelTabProps> = ({
  state,
  initialSection='trips',initialAddTrip=false,onOpenReminders,
  onAddTrip,
  onDeleteTrip,
  onAddSchengenStay,
  onDeleteSchengenStay,
  onAddExpense,
  onDeleteExpense,
  onUpdateTaxPresence,
  onOpenPricing,
}) => {
  const [subTab, setSubTab] = useState<'trips' | 'day' | 'visas' | 'expenses' | 'converter' | 'tax'>(initialSection);
  const [visaSegment, setVisaSegment] = useState<'visas' | 'documents'>('visas');
  const [expenseScope, setExpenseScope] = useState<'All' | 'Trip' | 'Stop'>('Trip');
  
  const [isAddTripOpen, setIsAddTripOpen] = useState(initialAddTrip);
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [isAddSchengenOpen, setIsAddSchengenOpen] = useState(false);
  const [isAddVisaDocOpen, setIsAddVisaDocOpen] = useState(false);

  // New Trip form state
  const [newCity, setNewCity] = useState('');
  const [newCountry, setNewCountry] = useState('');
  const [newArrival, setNewArrival] = useState(localToday);
  const [newDeparture, setNewDeparture] = useState(localToday);
  const [newHousingStatus, setNewHousingStatus] = useState<'Booked' | 'Searching' | 'Friends/Family' | 'Co-living'>('Searching');
  const [newHousingCost, setNewHousingCost] = useState(0);
  const [newVisaType, setNewVisaType] = useState('Unverified');

  // New Expense form state
  const [expDesc, setExpDesc] = useState('');
  const [expCategory, setExpCategory] = useState<NomadExpense['category']>('Accommodation');
  const [expAmount, setExpAmount] = useState<number>(0);
  const [travelExpenseRate,setTravelExpenseRate]=useState('');
  const [travelExpenseDate,setTravelExpenseDate]=useState(localToday);
  const [expenseError,setExpenseError]=useState('');
  const [expCurrency, setExpCurrency] = useState('EUR');

  // New Schengen stay form state
  const [stayCountry, setStayCountry] = useState('Portugal');

  // Intelligence Engine Hook
  const profile = buildIntelligenceProfile(state as any);
  const newTripCode = countryCodeFor(newCountry);
  const mockTrip = { id: 'temp', city: newCity, country: newCountry, countryCode: newTripCode, arrivalDate: newArrival, departureDate: newDeparture, accommodationStatus: newHousingStatus, housingCostUSD: newHousingCost, visaType: newVisaType };
  const tripValidation = newCity && newTripCode && newArrival && newDeparture ? validateTrip(profile, mockTrip as any) : null;
  const [stayCode, setStayCode] = useState('PT');
  const [stayEntry, setStayEntry] = useState(localToday);
  const [stayExit, setStayExit] = useState(localToday);

  // Currency Converter state
  const [calcAmount, setCalcAmount] = useState<number>(100);
  const [calcFrom, setCalcFrom] = useState('EUR');
  const [calcTo, setCalcTo] = useState('USD');

  const fromCurrency = getCurrency(calcFrom);
  const toCurrency = getCurrency(calcTo);
  const convertedNumeric = convertCurrency(calcAmount, calcFrom, calcTo);
  const formattedConverted = formatConvertedAmount(convertedNumeric, calcTo);
  const unitRate = (toCurrency.ratePerUSD / fromCurrency.ratePerUSD);
  const inverseRate = (fromCurrency.ratePerUSD / toCurrency.ratePerUSD);

  const handleSwapCurrencies = () => {
    const temp = calcFrom;
    setCalcFrom(calcTo);
    setCalcTo(temp);
  };

  const [travelError,setTravelError]=useState('');
  const lock=useRef(false),[saving,setSaving]=useState(false);
  const handleSaveTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCity.trim() || !newTripCode || !validInterval(newArrival,newDeparture) || !Number.isFinite(newHousingCost) || newHousingCost<0 || newHousingCost>100000000) {setTravelError('Select a country and valid arrival and departure dates.');return;}
    setTravelError('');
    if(lock.current)return;lock.current=true;setSaving(true);
    try{await onAddTrip({
      id: `trip-${Date.now()}`,
      city: newCity,
      country: newCountry,
      countryCode: newTripCode,
      arrivalDate: newArrival,
      departureDate: newDeparture,
      accommodationStatus: newHousingStatus,
      housingCostUSD: Number(newHousingCost) || 0,
      visaType: newVisaType,
      timezone: 'UTC',
    });}catch{setTravelError('Could not save locally. Your form has been retained.');return;}finally{lock.current=false;setSaving(false);}
    setNewCity('');
    setNewCountry('');
    setIsAddTripOpen(false);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expDesc || expAmount <= 0) return;
    const amountUSD=convertedAmount(expAmount,expCurrency,expCurrency==='USD'?1:Number(travelExpenseRate));
    if(amountUSD===null||!validInterval(travelExpenseDate,travelExpenseDate)){setExpenseError('Enter a valid date, amount and conversion rate.');return;}
    setExpenseError('');
    if(lock.current)return;lock.current=true;setSaving(true);
    try{await onAddExpense({
      id: `exp-${Date.now()}`,
      date: travelExpenseDate,
      description: expDesc,
      category: expCategory,
      amount: expAmount,
      currency: expCurrency,
      amountUSD,
    });}catch{setExpenseError('Could not save locally. Your form has been retained.');return;}finally{lock.current=false;setSaving(false);}
    setExpDesc('');
    setExpAmount(0);
    setIsAddExpenseOpen(false);
  };

  const handleSaveSchengenStay = async (e: React.FormEvent) => {
    e.preventDefault();
    if(!validInterval(stayEntry,stayExit)||stayExit>localToday()||!SCHENGEN_COUNTRIES.some(c=>c.code===stayCode)){setTravelError('Select a Schengen country and valid historical dates.');return;}
    setTravelError('');
    if(lock.current)return;lock.current=true;setSaving(true);
    try{await onAddSchengenStay({
      id: `stay-${Date.now()}`,
      country: stayCountry,
      countryCode: stayCode,
      entryDate: stayEntry,
      exitDate: stayExit,
      notes: 'Added from Travel tab',
    });}catch{setTravelError('Could not save locally. Your form has been retained.');return;}finally{lock.current=false;setSaving(false);}
    setIsAddSchengenOpen(false);
  };

  return (
    <div id="travel-view" className="space-y-5 max-w-5xl mx-auto">
      <header className="nd-consumer-intro nd-explore-intro"><div><p className="nd-eyebrow">YOUR JOURNEY</p><h1 className="nd-page-title mt-2">Travel</h1><p className="mt-2 text-sm text-stone-600">Trips, plans and important dates.</p></div><button className="nd-primary" onClick={()=>{setTravelError('');setIsAddTripOpen(true);}}><Plus size={18}/> Plan a trip</button></header>
      {/* Subtabs */}
      <div className="flex bg-slate-100 p-1 rounded-xl overflow-x-auto gap-1 no-scrollbar border border-slate-200/80">
        <button
          aria-pressed={subTab === 'trips'} onClick={() => setSubTab('trips')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
            subTab === 'trips' ? 'bg-orange-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Plane className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Trips</span>
        </button>

        <button
          aria-pressed={subTab === 'day'} onClick={() => setSubTab('day')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
            subTab === 'day' ? 'bg-orange-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Day Plan</span>
        </button>

        <button
          aria-pressed={subTab === 'visas'} onClick={() => setSubTab('visas')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
            subTab === 'visas' ? 'bg-orange-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileText className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Visas & Docs</span>
        </button>

        <button
          aria-pressed={subTab === 'expenses'} onClick={() => setSubTab('expenses')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
            subTab === 'expenses' ? 'bg-orange-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <DollarSign className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Expenses</span>
        </button>

        <button
          aria-pressed={subTab === 'converter'} onClick={() => setSubTab('converter')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
            subTab === 'converter' ? 'bg-orange-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ArrowRightLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>FX</span>
        </button>

        <button
          aria-pressed={subTab === 'tax'} onClick={() => setSubTab('tax')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
            subTab === 'tax' ? 'bg-orange-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Scale className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Tax</span>
        </button>
      </div>

      {/* ================= 1. TRIPS VIEW ================= */}
      {subTab === 'trips' && (
        <div className="space-y-4">
          
          {state.trips.length === 0 && (
            <div className="bg-white rounded-xl p-8 border border-stone-200/80 shadow-xs flex flex-col items-center text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-orange-50 text-orange-600 flex items-center justify-center">
                <Globe className="w-6 h-6" strokeWidth={1.5} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-stone-900">No upcoming trips</h3>
                <p className="text-xs text-stone-500 mt-1 max-w-sm mx-auto">
                  Add your first destination.
                </p>
              </div>
              <button
                onClick={() => setIsAddTripOpen(true)}
                className="mt-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-xl text-xs transition-colors shadow-xs"
              >
                Add Destination
              </button>
            </div>
          )}

          <div className="pt-2">
            <div className="flex items-center justify-between pb-2">
              <h4 className="text-xs font-semibold uppercase text-stone-400 tracking-wider">
                Your trip timeline
              </h4>
              {state.trips.length > 0 && (
                <button
                  onClick={() => setIsAddTripOpen(true)}
                  className="text-xs font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Add Destination</span>
                </button>
              )}
            </div>

            <div className="nd-trip-timeline">
              {[...state.trips].sort((a,b)=>a.arrivalDate.localeCompare(b.arrivalDate)).map((trip) => (
                <div
                  key={trip.id}
                  className="nd-trip-timeline-card bg-white rounded-xl p-4 border border-stone-200/80 shadow-xs flex items-center gap-3.5 justify-between group hover:border-orange-200 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {findDestinationPhoto(trip.city,trip.countryCode) ? (<div className="nd-trip-photo"><DestinationPhoto image={findDestinationPhoto(trip.city,trip.countryCode)?.image} label={trip.city}/></div>) : trip.coverUrl ? (
                      <img
                        src={trip.coverUrl}
                        alt={trip.city}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-xl object-cover shrink-0 shadow-xs border border-stone-100"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-orange-50 text-orange-600 font-semibold flex items-center justify-center shrink-0">
                        <Plane className="w-6 h-6" strokeWidth={1.75} />
                      </div>
                    )}
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-semibold text-stone-900 break-words">{trip.city}</h4>
                        <span className="text-xs text-stone-400 font-normal">{trip.country}</span>
                      </div>
                      <p className="text-xs text-stone-500 font-normal">
                        {trip.arrivalDate} → {trip.departureDate}
                      </p>
                      <p className="nd-trip-status">{trip.departureDate<localToday()?'Past trip':trip.arrivalDate>localToday()?'Upcoming':'Current stay'}</p><p className="text-xs text-stone-600">{trip.accommodationStatus}{trip.visaType?' · '+trip.visaType:''} </p>
                    </div>
                  </div>
                  <button type="button" aria-label={'Delete trip to '+trip.city}
                    onClick={() => onDeleteTrip(trip.id)}
                    className="p-2 text-stone-300 hover:text-rose-500 rounded-lg shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================= 2. DAY PLANNER VIEW (Screenshot 4) ================= */}
      {subTab === 'day' && (
        <div className="space-y-4">
          <ManualDayPlanner activities={state.dayActivities || []} currentCity={state.currentCity} />
        </div>
      )}

      {/* ================= 3. VISAS & DOCS VIEW (Screenshot 2) ================= */}
      {subTab === 'visas' && (
        <div className="space-y-5">
          <CompliancePanel onOpenReminders={onOpenReminders} state={state} onLogStay={()=>{setTravelError('');setIsAddSchengenOpen(true);}} onDeleteStay={onDeleteSchengenStay}/>
        </div>
      )}

      {/* ================= 4. EXPENSES VIEW (Screenshot 5) ================= */}
      {subTab === 'expenses' && (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-3 gap-3">{[{label:'Recorded expenses',value:usd(workspaceMetrics(state).totalSpend)},{label:'This month',value:usd(workspaceMetrics(state).monthSpend)},{label:'Transactions',value:String(state.expenses.length)}].map(item=><div key={item.label} className="nd-card"><p className="nd-metric-label">{item.label}</p><p className="nd-metric">{item.value}</p></div>)}</div><p className="text-xs text-stone-600">Workspace expenses, not allocated to individual trips.</p>
          {/* Recent Expenses List matching Screenshot 5 */}
          <div className="bg-white rounded-xl p-5 border border-stone-200/80 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-stone-900">Recent Expenses</h4>
              <button
                onClick={() => setIsAddExpenseOpen(true)}
                className="text-xs font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.75} /> Add expense
              </button>
            </div>

            <div className="space-y-3">
              {!state.expenses.length&&<p className="text-sm text-stone-500 py-4">No expenses recorded yet.</p>}
              {state.expenses.map((exp) => (
                <div
                  key={exp.id}
                  className="flex items-center justify-between pb-3 border-b border-stone-100 last:border-0 last:pb-0"
                >
                  <div className="space-y-0.5">
                    <h5 className="font-semibold text-stone-900 text-xs">{exp.description}</h5>
                    <p className="text-[11px] text-stone-400 font-normal">
                      {exp.category} · {exp.date}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-stone-900 text-xs font-display">
                      ${exp.amountUSD}
                    </span>
                    <button
                      onClick={() => onDeleteExpense(exp.id)}
                      className="text-stone-300 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Floating orange add button */}
          <div className="flex justify-end pt-2">
            <button
              onClick={() => setIsAddExpenseOpen(true)}
              className="w-12 h-12 rounded-full bg-orange-500 hover:bg-orange-600 text-white shadow-md shadow-orange-500/20 flex items-center justify-center transition-all transform active:scale-95 cursor-pointer"
              title="Add Expense"
            >
              <Plus className="w-6 h-6" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      )}

      {/* ================= 5. FX CONVERTER ================= */}
      {subTab === 'converter' && (
        <div className="bg-white rounded-xl p-6 border border-stone-200/80 shadow-xs space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center font-semibold">
                <ArrowRightLeft className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div>
                <h3 className="font-semibold text-stone-900 text-base">Nomad Multi-Currency Converter</h3>
                <p className="text-xs text-stone-500 font-normal">Reference exchange-rate estimates · verify current rates before converting</p>
              </div>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-50 border border-orange-200/80 text-[11px] font-medium text-orange-700">
              <Sparkles className="w-3 h-3 text-orange-500" strokeWidth={1.75} />
              {NOMAD_CURRENCIES.length} Currencies
            </span>
          </div>

          <div className="space-y-4">
            {/* Amount input & Quick Chips */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-stone-700">Amount</label>
                <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
                  {[20, 50, 100, 500, 1000, 5000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCalcAmount(preset)}
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                        calcAmount === preset
                          ? 'bg-orange-600 text-white shadow-xs'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      {preset >= 1000 ? `${preset / 1000}k` : preset}
                    </button>
                  ))}
                </div>
              </div>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={calcAmount}
                  onChange={(e) => setCalcAmount(Math.max(0, Number(e.target.value)))}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 text-xl font-semibold text-stone-900 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500/20"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-stone-400">
                  {fromCurrency.code} ({fromCurrency.symbol})
                </span>
              </div>
            </div>

            {/* From, Swap, and To Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">From</label>
                <select
                  value={calcFrom}
                  onChange={(e) => setCalcFrom(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs font-medium bg-white text-stone-800 focus:outline-none focus:border-orange-500"
                >
                  {CURRENCY_REGIONS.map((reg) => (
                    <optgroup key={reg} label={`— ${reg} —`}>
                      {NOMAD_CURRENCIES.filter((c) => c.region === reg).map((curr) => (
                        <option key={curr.code} value={curr.code}>
                          {curr.flag} {curr.code} ({curr.symbol}) — {curr.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                {fromCurrency.hub && (
                  <p className="text-[10px] text-stone-400 mt-1 truncate font-normal">
                    {fromCurrency.flag} {fromCurrency.hub}
                  </p>
                )}
              </div>

              {/* Swap Button */}
              <div className="flex justify-center pt-2 sm:pt-4">
                <button
                  type="button"
                  onClick={handleSwapCurrencies}
                  title="Swap currencies"
                  className="w-10 h-10 rounded-xl bg-orange-50 hover:bg-orange-100 border border-orange-200/80 text-orange-600 flex items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-xs cursor-pointer"
                >
                  <ArrowRightLeft className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">To</label>
                <select
                  value={calcTo}
                  onChange={(e) => setCalcTo(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs font-medium bg-white text-stone-800 focus:outline-none focus:border-orange-500"
                >
                  {CURRENCY_REGIONS.map((reg) => (
                    <optgroup key={reg} label={`— ${reg} —`}>
                      {NOMAD_CURRENCIES.filter((c) => c.region === reg).map((curr) => (
                        <option key={curr.code} value={curr.code}>
                          {curr.flag} {curr.code} ({curr.symbol}) — {curr.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                {toCurrency.hub && (
                  <p className="text-[10px] text-stone-400 mt-1 truncate font-normal">
                    {toCurrency.flag} {toCurrency.hub}
                  </p>
                )}
              </div>
            </div>

            {/* Popular Nomad Pairs */}
            <div>
              <span className="text-[11px] font-semibold text-stone-500 block mb-1.5">
                Popular Nomad Pairs:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { from: 'USD', to: 'THB', label: 'USD ⇄ THB (Thailand)' },
                  { from: 'USD', to: 'IDR', label: 'USD ⇄ IDR (Bali)' },
                  { from: 'EUR', to: 'USD', label: 'EUR ⇄ USD' },
                  { from: 'USD', to: 'MXN', label: 'USD ⇄ MXN (Mexico)' },
                  { from: 'USD', to: 'VND', label: 'USD ⇄ VND (Vietnam)' },
                  { from: 'EUR', to: 'BGN', label: 'EUR ⇄ BGN (Bansko)' },
                  { from: 'USD', to: 'JPY', label: 'USD ⇄ JPY (Japan)' },
                  { from: 'USD', to: 'COP', label: 'USD ⇄ COP (Colombia)' },
                  { from: 'EUR', to: 'GBP', label: 'EUR ⇄ GBP' },
                  { from: 'USD', to: 'AED', label: 'USD ⇄ AED (Dubai)' },
                ].map((pair) => (
                  <button
                    key={`${pair.from}-${pair.to}`}
                    type="button"
                    onClick={() => {
                      setCalcFrom(pair.from);
                      setCalcTo(pair.to);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                      calcFrom === pair.from && calcTo === pair.to
                        ? 'bg-orange-500 border-orange-500 text-white'
                        : 'bg-stone-50 border-stone-200/80 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {pair.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Converted Value Card */}
            <div className="p-5 bg-gradient-to-br from-orange-50 to-amber-50 rounded-xl border border-orange-200 text-center space-y-2">
              <span className="text-xs text-orange-800 font-semibold uppercase tracking-wider block">
                Converted Value
              </span>
              <div className="flex items-center justify-center gap-2">
                <span className="text-3xl font-semibold text-stone-900 tracking-tight font-display">
                  {formattedConverted}
                </span>
                <span className="text-sm font-semibold text-orange-700 self-end mb-1">
                  {calcTo}
                </span>
              </div>

              {/* Rate equation */}
              <div className="pt-2 border-t border-orange-200/70 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-stone-600 font-normal">
                <span>
                  1 {calcFrom} = <strong className="text-stone-900 font-semibold">{unitRate < 0.001 ? unitRate.toFixed(6) : unitRate < 1 ? unitRate.toFixed(4) : unitRate.toLocaleString('en-US', { maximumFractionDigits: 2 })}</strong> {calcTo}
                </span>
                <span className="text-stone-300">|</span>
                <span>
                  1 {calcTo} = <strong className="text-stone-900 font-semibold">{inverseRate < 0.001 ? inverseRate.toFixed(6) : inverseRate < 1 ? inverseRate.toFixed(4) : inverseRate.toLocaleString('en-US', { maximumFractionDigits: 2 })}</strong> {calcFrom}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= 6. TAX VIEW ================= */}
      {subTab === 'tax' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl p-6 border border-stone-200/80 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center font-semibold">
                <Scale className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div>
                <h3 className="font-semibold text-stone-900 text-base">Recorded tax presence</h3>
                <p className="text-xs text-stone-500 font-normal">Day counts are planning information, not a tax residency determination.</p>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              {state.taxPresences.map((tp) => (
                <div key={tp.id} className="p-4 bg-stone-50 rounded-xl border border-stone-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-stone-900 text-sm">{tp.country}</span>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                      tp.daysSpent > tp.maxSafeDays ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {tp.daysSpent} / {tp.maxSafeDays || 1} days
                    </span>
                  </div>
                  <div className="w-full h-2 bg-stone-200 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-orange-500 rounded-full" 
                      style={{ width: `${(tp.daysSpent / (tp.maxSafeDays || 183)) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Add Trip Modal */}
      {isAddTripOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSaveTrip} className="bg-white rounded-xl p-6 max-w-md w-full max-h-[90vh] overflow-auto shadow-xl border border-stone-200 space-y-4 animate-in fade-in">{travelError&&<p role="alert" className="text-xs text-red-700">{travelError}</p>}
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-stone-900 text-base">Add Trip Destination</h3>
              <button
                type="button"
                onClick={() => setIsAddTripOpen(false)}
                className="w-7 h-7 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            {/* 1-Tap Fast Nomad Hub Presets (No manual typing required) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-stone-700">Popular Nomad Hubs</label>
                <button
                  type="button"
                  onClick={() => {
                    if (state.currentCity) {
                      const parts = state.currentCity.split(',').map(s => s.trim());
                      setNewCity(parts[0] || '');
                      setNewCountry(parts[1] || '');
                      setNewArrival(localToday());
                    }
                  }}
                  className="text-[11px] text-orange-600 hover:text-orange-700 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <MapPin className="w-3 h-3" strokeWidth={1.75} />
                  <span>Use saved city</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { city: 'Chiang Mai', country: 'Thailand', flag: '🇹🇭', cost: 450, visa: 'DTV 60d' },
                  { city: 'Lisbon', country: 'Portugal', flag: '🇵🇹', cost: 1200, visa: 'Schengen 90d' },
                  { city: 'Bali (Canggu)', country: 'Indonesia', flag: '🇮🇩', cost: 750, visa: 'VoA B213' },
                  { city: 'Mexico City', country: 'Mexico', flag: '🇲🇽', cost: 950, visa: 'FMM 180d' },
                  { city: 'Bansko', country: 'Bulgaria', flag: '🇧🇬', cost: 420, visa: 'Schengen 90d' },
                  { city: 'Barcelona', country: 'Spain', flag: '🇪🇸', cost: 1300, visa: 'Schengen 90d' },
                ].map((preset) => (
                  <button
                    key={preset.city}
                    type="button"
                    onClick={() => {
                      setNewCity(preset.city);
                      setNewCountry(preset.country);
                      setNewHousingCost(0);
                      setNewVisaType('Unverified');
                    }}
                    className="px-2.5 py-1 rounded-full bg-stone-100 hover:bg-orange-50 hover:text-orange-700 text-stone-700 text-[11px] font-medium border border-stone-200 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <span>{preset.flag}</span>
                    <span>{preset.city}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">City</label>
                <input
                  type="text"
                  required
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  placeholder="e.g. Mexico City"
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-normal focus:outline-none focus:border-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Country</label>
                <select required value={newCountry} onChange={e=>setNewCountry(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-xs"><option value="">Select country</option>{COUNTRY_OPTIONS.map(c=><option key={c.code} value={c.name}>{c.name}</option>)}</select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Arrival Date</label>
                <input
                  type="date"
                  value={newArrival}
                  onChange={(e) => setNewArrival(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-normal focus:outline-none focus:border-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Departure Date</label>
                <input
                  type="date"
                  value={newDeparture}
                  onChange={(e) => setNewDeparture(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-normal focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>

            {tripValidation&&<TripValidationPanel validation={tripValidation}/>}
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddTripOpen(false)}
                className="flex-1 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold rounded-xl text-xs cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit" disabled={saving}
                className="flex-1 py-2.5 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-xl text-xs shadow-xs transition-colors cursor-pointer"
              >
                Save Trip
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Expense Modal */}
      {isAddExpenseOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSaveExpense} className="bg-white rounded-xl p-6 max-w-md w-full shadow-xl border border-stone-200 space-y-4 animate-in fade-in">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-stone-900 text-base">Log Travel Expense</h3>
              <button
                type="button"
                onClick={() => setIsAddExpenseOpen(false)}
                className="w-7 h-7 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Description</label>
              <input
                type="text"
                required
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="e.g. Flight to BKK, Coworking pass, Dinner"
                className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-normal focus:outline-none focus:border-orange-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Amount</label>
                <input
                  type="number"
                  required
                  value={expAmount}
                  onChange={(e) => setExpAmount(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-normal focus:outline-none focus:border-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Currency</label>
                <select
                  value={expCurrency}
                  onChange={(e) => {setExpCurrency(e.target.value);setTravelExpenseRate('');}}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-semibold bg-white focus:outline-none focus:border-orange-500"
                >
                  {CURRENCY_REGIONS.map((reg) => (
                    <optgroup key={reg} label={`— ${reg} —`}>
                      {NOMAD_CURRENCIES.filter((c) => c.region === reg).map((curr) => (
                        <option key={curr.code} value={curr.code}>
                          {curr.flag} {curr.code} ({curr.symbol}) — {curr.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            </div>

            <div>
              {expenseError&&<p role="alert" className="text-xs text-red-700">{expenseError}</p>}
              <label className="block text-xs mb-2">Expense date<input required type="date" value={travelExpenseDate} onChange={e=>setTravelExpenseDate(e.target.value)} className="block w-full border rounded-xl p-2"/></label>
              {expCurrency!=='USD'&&<label className="block text-xs mb-2">Actual USD per 1 {expCurrency}<input required type="number" min="0.00000001" step="any" value={travelExpenseRate} onChange={e=>setTravelExpenseRate(e.target.value)} className="block w-full border rounded-xl p-2"/></label>}
              <label className="block text-xs font-semibold text-stone-700 mb-1">Category</label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value as any)}
                className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-medium bg-white focus:outline-none focus:border-orange-500"
              >
                <option value="Accommodation">Accommodation</option>
                <option value="Transport">Transport / Flights</option>
                <option value="Food & Dining">Food & Dining</option>
                <option value="Coworking">Coworking</option>
                <option value="Visa & Legal">Visa & Legal</option>
                <option value="Entertainment">Entertainment</option>
              </select>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddExpenseOpen(false)}
                className="flex-1 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold rounded-xl text-xs cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit" disabled={saving}
                className="flex-1 py-2.5 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-xl text-xs shadow-xs transition-colors cursor-pointer"
              >
                Save Expense
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Schengen Stay Modal */}
      {isAddSchengenOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSaveSchengenStay} className="bg-white rounded-xl p-6 max-w-md w-full shadow-xl border border-stone-200 space-y-4 animate-in fade-in">{travelError&&<p role="alert" className="text-xs text-red-700">{travelError}</p>}<p className="text-xs text-stone-600">Record only days subject to the standard short-stay calculation.</p>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-stone-900 text-base">Record Schengen Entry</h3>
              <button
                type="button"
                onClick={() => setIsAddSchengenOpen(false)}
                className="w-7 h-7 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Country</label>
              <select required value={stayCode} onChange={e=>{const c=SCHENGEN_COUNTRIES.find(c=>c.code===e.target.value);if(c){setStayCountry(c.name);setStayCode(c.code);}}} className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-xs">{SCHENGEN_COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Entry Date</label>
                <input
                  type="date"
                  value={stayEntry}
                  onChange={(e) => setStayEntry(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-normal focus:outline-none focus:border-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Exit Date</label>
                <input
                  type="date"
                  value={stayExit}
                  onChange={(e) => setStayExit(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-normal focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddSchengenOpen(false)}
                className="flex-1 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold rounded-xl text-xs cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit" disabled={saving}
                className="flex-1 py-2.5 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-xl text-xs shadow-xs transition-colors cursor-pointer"
              >
                Save Stay
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
