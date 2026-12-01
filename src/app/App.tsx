import React, { useEffect, useState, lazy, Suspense } from 'react';
import { useNomadStore } from '../stores/useNomadStore';
import { Navigation, WorkspaceSections } from '../components/navigation/Navigation';
import {useReminders} from '../features/notifications/useReminders';
import {buildReminders} from '../features/notifications/reminderModel';
import {localToday} from '../utils/compliance';
import { TopHeader } from '../components/layout/TopHeader';
import { SyncStatus } from '../components/feedback/SyncStatus';
import { OfflineIndicator } from '../components/feedback/OfflineIndicator';

import { useLiveQuery } from 'dexie-react-hooks';
import { db, type LocalTrip, type LocalExpense, type LocalIncome, type LocalSchengenStay, type LocalTaxPresence, type LocalGoal } from '../lib/db';
import { useAuth } from '../features/auth/AuthContext';
import { safePreferences } from '../features/auth/profilePreferences';
import { AppServices } from '../services/appServices';
import { SyncService } from '../services/syncService';

import {InstallPanel,UpdateBanner} from '../features/pwa/InstallPanel';
import {PageBoundary,PageLoading} from '../features/pwa/PageBoundary';
import {AccountNavigation} from '../features/account/AccountNavigation';
const AccountHelp=lazy(()=>import('../features/account/AccountHelp').then(m=>({default:m.AccountHelp})));
const AccountSecurity=lazy(()=>import('../features/auth/AccountSecurity').then(m=>({default:m.AccountSecurity})));
const LegalCenter=lazy(()=>import('../features/account/LegalCenter').then(m=>({default:m.LegalCenter})));
const ExploreTab=lazy(()=>import('../features/explore/ExploreTab').then(m=>({default:m.ExploreTab})));
const TravelTab=lazy(()=>import('../features/travel/TravelTab').then(m=>({default:m.TravelTab})));
const SocialTab=lazy(()=>import('../features/community/SocialTab').then(m=>({default:m.SocialTab})));
const DocumentVault=lazy(()=>import('../features/documents/DocumentVault').then(m=>({default:m.DocumentVault})));
const FinanceTab=lazy(()=>import('../features/finance/FinanceTab').then(m=>({default:m.FinanceTab})));
const AIConciergeTab=lazy(()=>import('../features/intelligence/components/ai/AIConciergeTab').then(m=>({default:m.AIConciergeTab})));
const ProfileTab=lazy(()=>import('../features/profile/ProfileTab').then(m=>({default:m.ProfileTab})));
const RelocationWorkspace=lazy(()=>import('../features/life/RelocationWorkspace').then(m=>({default:m.RelocationWorkspace})));
const NotificationCenter=lazy(()=>import('../features/notifications/NotificationCenter').then(m=>({default:m.NotificationCenter})));
const BillingPanel=lazy(()=>import('../features/billing/BillingPanel').then(m=>({default:m.BillingPanel})));
import {useBilling} from '../features/billing/useBilling';
import {useFinanceSettings} from '../features/finance/useFinanceSettings';
const HomeDashboard=lazy(()=>import('../features/dashboard/HomeDashboard').then(m=>({default:m.HomeDashboard})));
const OnboardingModal=lazy(()=>import('../components/modals/OnboardingModal').then(m=>({default:m.OnboardingModal})));
const PricingModal=lazy(()=>import('../components/modals/PricingModal').then(m=>({default:m.PricingModal})));
const AuthModal=lazy(()=>import('../components/modals/AuthModal').then(m=>({default:m.AuthModal})));
const RecoveryScreen=lazy(()=>import('../features/auth/RecoveryScreen').then(m=>({default:m.RecoveryScreen})));
const MfaChallenge=lazy(()=>import('../features/auth/MfaChallenge').then(m=>({default:m.MfaChallenge})));
const AccountSetup=lazy(()=>import('../features/auth/AccountSetup').then(m=>({default:m.AccountSetup})));
const LandingPage=lazy(()=>import('./LandingPage').then(m=>({default:m.LandingPage})));
export function App() {
  const { user, isLoading, recovery,mfaRequired,verificationError,retryVerification,signOut } = useAuth();
  const [signOutError,setSignOutError]=useState('');
  if(window.location.pathname==='/legal')return <main className="nomados-workspace min-h-screen p-4 sm:p-8"><PageBoundary><Suspense fallback={<PageLoading/>}><LegalCenter standalone/></Suspense></PageBoundary></main>;
  if (isLoading) return <main role="status" className="min-h-screen grid place-items-center text-stone-600">Loading NomadOS…</main>;
  if(verificationError)return <main className="min-h-screen grid place-items-center p-4"><section className="nd-card max-w-sm space-y-3"><h1 className="font-semibold">Verify your session</h1><p role="alert" className="text-sm">{verificationError}</p>{signOutError&&<p role="alert" className="text-xs text-red-700">{signOutError}</p>}<button className="nd-primary" onClick={retryVerification}>Retry verification</button><button className="nd-secondary" onClick={()=>{setSignOutError('');void signOut('local').catch(()=>setSignOutError('Sign-out could not be confirmed. Retry online.'));}}>Sign out</button></section></main>;
  if(mfaRequired)return <PageBoundary><Suspense fallback={<PageLoading/>}><MfaChallenge/></Suspense></PageBoundary>;
  if (recovery || window.location.pathname === '/reset-password') return <PageBoundary><Suspense fallback={<PageLoading/>}><RecoveryScreen /></Suspense></PageBoundary>;
  return <Workspace key={user?.id ?? 'guest'} />;
}
function Workspace() {
  const storeState = useNomadStore();
  const { user: authUser, signOut, savePreferences } = useAuth();
  const financeController=useFinanceSettings(authUser?.id);
  const billing=useBilling(authUser?.id);
  const reminderController=useReminders(authUser?.id);
  const [today,setToday]=useState(localToday);
  useEffect(()=>{const timer=window.setInterval(()=>setToday(localToday()),60000);return()=>window.clearInterval(timer);},[]);
  const preferences = safePreferences(authUser?.user_metadata.nomados_preferences);
  
  const [activeTab, setActiveTab] = useState<'home'|'travel'|'finance'|'explore'|'social'|'me'|'ai'|'life'|'vault'|'alerts'>('home');
  const [visited,setVisited]=useState({life:false,alerts:false});
  useEffect(()=>{if(activeTab==='life'||activeTab==='alerts')setVisited(v=>v[activeTab]?v:{...v,[activeTab]:true});},[activeTab]);
  const [travelStart,setTravelStart]=useState<'trips'|'visas'>('trips');
  const [newTripRequest,setNewTripRequest]=useState(0);
  const navigate=(tab:typeof activeTab)=>{setTravelStart('trips');setNewTripRequest(0);setActiveTab(tab);window.scrollTo({top:0,behavior:'instant'});};
  const [viewMode, setViewMode] = useState<'landing'|'app'>(authUser ? 'app' : 'landing');
  const [isPricingOpen, setIsPricingOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(!!authUser && !preferences.onboardingComplete);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Never auto-import legacy shared storage into a new account.
  useEffect(() => {
    if (!authUser) return;
    const sync = () => { void SyncService.syncAll(authUser.id); };
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    const timer=window.setInterval(sync, 30000);
    return () => {window.removeEventListener('online', sync);window.removeEventListener('offline',sync);window.clearInterval(timer);};
  }, [authUser?.id]);

  // Read data from Dexie
  const liveTrips = useLiveQuery<LocalTrip[]>(() => authUser ? db.trips.where('user_id').equals(authUser.id).filter(x => !x.deleted_at).toArray() : Promise.resolve([]), [authUser?.id]) || [];
  const liveExpenses = useLiveQuery<LocalExpense[]>(() => authUser ? db.expenses.where('user_id').equals(authUser.id).filter(x => !x.deleted_at).toArray() : Promise.resolve([]), [authUser?.id]) || [];
  const liveIncomes = useLiveQuery<LocalIncome[]>(() => authUser ? db.income.where('user_id').equals(authUser.id).filter(x => !x.deleted_at).toArray() : Promise.resolve([]), [authUser?.id]) || [];
  const liveSchengen = useLiveQuery<LocalSchengenStay[]>(() => authUser ? db.schengenStays.where('user_id').equals(authUser.id).filter(x => !x.deleted_at).toArray() : Promise.resolve([]), [authUser?.id]) || [];
  const liveTax = useLiveQuery<LocalTaxPresence[]>(() => authUser ? db.taxPresence.where('user_id').equals(authUser.id).filter(x => !x.deleted_at).toArray() : Promise.resolve([]), [authUser?.id]) || [];
  const liveGoals = useLiveQuery<LocalGoal[]>(() => authUser ? db.goals.where('user_id').equals(authUser.id).filter(x => !x.deleted_at).toArray() : Promise.resolve([]), [authUser?.id]) || [];

  // Re-map Dexie records back to expected UI types
  const state = {
    ...storeState,
    monthlyBudgetUSD: financeController.settings.monthly_budget,
    savingsTotalUSD: financeController.settings.savings,
    taxBufferPercentage: financeController.settings.reserve_percent,
    user: { ...storeState.user, ...(authUser ? { nationality: '', nationalityCode: '', profession: '', ...preferences, id: authUser.id, name: preferences.name || (typeof authUser.user_metadata?.first_name === 'string' ? authUser.user_metadata.first_name.slice(0,80) : 'Nomad') } : {}), isPro: false, subscriptionPlan: 'free' as const },
    currentCity: authUser ? (preferences.currentCity || '') : storeState.currentCity,
    hasCompletedOnboarding: authUser ? !!preferences.onboardingComplete : storeState.hasCompletedOnboarding,
    trips: !authUser ? storeState.trips : liveTrips.map(t => ({ id: t.id, city: t.city, country: t.country, countryCode: t.country_code, arrivalDate: t.arrival_date, departureDate: t.departure_date, accommodationStatus: t.accommodation_status as any, housingCostUSD: t.housing_cost_usd, visaType: t.visa_type || '', timezone: t.timezone || 'UTC', coverUrl: t.cover_url, notes: t.notes })),
    expenses: !authUser ? storeState.expenses : liveExpenses.map(e => ({ id: e.id, date: e.date, description: e.description, category: e.category as any, amount: e.amount, currency: e.currency, amountUSD: e.amount_usd, isDeductible: e.is_deductible, notes: e.notes, receiptUrl: e.receipt_url })),
    incomes: !authUser ? storeState.incomes : liveIncomes.map(i => ({ id: i.id, source: i.source, type: i.type as any, monthlyAmountUSD: i.monthly_amount_usd, currency: i.currency, originalAmount: i.original_amount, clientCountry: i.client_country, taxable: i.taxable, notes: i.notes })),
    schengenStays: !authUser ? storeState.schengenStays : liveSchengen.map(s => ({ id: s.id, country: s.country, countryCode: s.country_code, entryDate: s.entry_date, exitDate: s.exit_date, notes: s.notes })),
    taxPresences: !authUser ? storeState.taxPresences : liveTax.map(t => ({ id: t.id, country: t.country, countryCode: t.country_code, daysSpent: t.days_spent, year: t.year, maxSafeDays: t.max_safe_days, maxDaysAllowed: t.max_days_allowed, taxResidencyRisk: t.tax_residency_risk as any, notes: t.notes })),
    financialGoals: !authUser ? storeState.financialGoals : liveGoals.map(g => ({ id: g.id, title: g.title, targetUSD: g.target_usd, currentUSD: g.current_usd, deadline: g.deadline, category: g.category as any, imageUrl: g.image_url || '' }))
  };

  const reminders=buildReminders(state as any,reminderController.settings,financeController.settings.recurring,reminderController.plan,reminderController.docs,today);
  // Handlers (writing to Dexie)
  const handleAddTrip = async (trip: any) => { 
    if(authUser) { await AppServices.addTrip(authUser.id, trip); SyncService.syncAll(authUser.id); }
    else storeState.addTrip(trip);
    showToast('Trip added!'); 
  };
  const handleDeleteTrip = async (id: any) => {try{ 
    if(authUser) { await AppServices.deleteTrip(authUser.id, id); SyncService.syncAll(authUser.id); }
    else storeState.deleteTrip(id);
    showToast('Trip deleted!'); 
    }catch{showToast('Local change could not be saved. Retry.');}
  };
  const handleAddExpense = async (exp: any) => { 
    if(authUser) { await AppServices.addExpense(authUser.id, exp); SyncService.syncAll(authUser.id); }
    else storeState.addExpense(exp);
    showToast(`Expense logged: $${exp.amountUSD}`); 
  };
  const handleDeleteExpense = async (id: any) => {try{ 
    if(authUser) { await AppServices.deleteExpense(authUser.id, id); SyncService.syncAll(authUser.id); }
    else storeState.deleteExpense(id);
    showToast('Expense removed'); 
    }catch{showToast('Local change could not be saved. Retry.');}
  };
  const handleAddSchengenStay = async (stay: any) => { 
    if(authUser) { await AppServices.addSchengenStay(authUser.id, stay); SyncService.syncAll(authUser.id); }
    else storeState.addSchengenStay(stay);
    showToast(`Recorded stay in ${stay.country}`); 
  };
  const handleDeleteSchengenStay = async (id: any) => {try{ 
    if(authUser) { await AppServices.deleteSchengenStay(authUser.id, id); SyncService.syncAll(authUser.id); }
    else storeState.deleteSchengenStay(id);
    showToast('Schengen stay entry removed'); 
    }catch{showToast('Local change could not be saved. Retry.');}
  };
  const handleAddIncome = async (inc: any) => { 
    if(authUser) { await AppServices.addIncome(authUser.id, inc); SyncService.syncAll(authUser.id); }
    else storeState.addIncome(inc);
    showToast(`Income stream added: +$${inc.monthlyAmountUSD}/mo`); 
  };
  const handleDeleteIncome = async (id: any) => {try{ 
    if(authUser) { await AppServices.deleteIncome(authUser.id, id); SyncService.syncAll(authUser.id); }
    else storeState.deleteIncome(id);
    showToast('Income stream removed'); 
    }catch{showToast('Local change could not be saved. Retry.');}
  };
  const handleUpdateGoal = async (id: any, amount: any) => { 
    if(authUser) { 
      const goal = liveGoals.find(g => g.id === id);
      if(!goal)throw Error('Goal not found');
      await AppServices.updateGoal(authUser.id, id, amount);
      SyncService.syncAll(authUser.id);
    }
    else storeState.updateGoal(id, amount);
    showToast('Goal contribution saved locally.'); 
  };
  const handleAddGoal = async (goal: any) => { 
    if(authUser) { await AppServices.addGoal(authUser.id, goal); SyncService.syncAll(authUser.id); }
    else storeState.addGoal(goal);
    showToast(`New goal created: ${goal.title}`); 
  };
  
  const handleUpdateTaxPresence = async (id: any, days: any) => {try{ 
    if(authUser) {
      const tp = state.taxPresences.find(t => t.id === id);
      if(!tp){showToast('Presence record not found');return;}
      await AppServices.updateTaxPresence(authUser.id, { ...tp, daysSpent: days });
      SyncService.syncAll(authUser.id);
    }
    else storeState.updateTaxPresence(id, days);
    showToast('Tax residency days updated'); 
    }catch{showToast('Local change could not be saved. Retry.');}
  };

  const handleUpdateUser = async (updated: any) => { if(authUser) await savePreferences(updated); else storeState.updateUser(updated); showToast('Profile updated!'); };
  const handleUpgradePro = (_plan: any) => { showToast('Paid subscriptions are not available during beta.'); };
  const handleAddCityToTrip = async (city: any) => {
    const start = new Date(), end = new Date(start); end.setDate(end.getDate() + 7);
    const date = (d: Date) => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
    await handleAddTrip({ id: crypto.randomUUID(), city: city.name, country: city.country, countryCode: city.countryCode, arrivalDate: date(start), departureDate: date(end), accommodationStatus: 'Searching', housingCostUSD: 0, visaType: 'Unverified', timezone: 'UTC', coverUrl: city.imageUrl });
    setActiveTab('travel'); setViewMode('app');
  };
  const handleUpdateTaxBuffer = (_pct: number) => {showToast('Use Finance overview to save your reserve.');};
  const handleUpdateMonthlyBudget = (_bdg: number) => {showToast('Use Finance overview to save your budget.');};
  
  const handleSignOut = async () => {
    try { await signOut(); } catch { showToast('Sign out failed. Please retry.'); return; }
    storeState.signOut();
    setViewMode('landing');
    showToast('Signed out successfully');
  };

  const handleSignIn = (userData: any) => {
    // Auth logic is handled within the modal, just close it
    setIsAuthOpen(false);
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 flex flex-col font-sans selection:bg-[#f54900] selection:text-white">
      <UpdateBanner/>
      {viewMode === 'landing' ? (
        <main className="flex-1 w-full">
          <PageBoundary><Suspense fallback={<PageLoading/>}><LandingPage
            state={state as any}
            onLaunchApp={(tab) => { setViewMode('app'); if (tab) setActiveTab(tab); }}
            onOpenPricing={() => setIsPricingOpen(true)}
            onOpenAuth={() => setIsAuthOpen(true)}
            onOpenOnboarding={() => setIsOnboardingOpen(true)}
          /></Suspense></PageBoundary>
        </main>
      ) : (
        <div className="nomados-workspace nd-consumer w-full min-h-screen flex flex-col lg:pl-60">
          <a href="#workspace-content" className="nd-skip-link">Skip to workspace content</a>
          <TopHeader reminderCount={reminders.length} state={state as any} activeTab={activeTab} onNavigateTab={navigate} onOpenPricing={() => setIsPricingOpen(true)} />
          {authUser && <SyncStatus userId={authUser.id} />}
          {!authUser && <div className="bg-[#fff3ed]/90 border-b border-[#f54900]/15 px-4 py-2 text-center text-xs text-stone-700">Guest preview · Sign in to save across devices. <button type="button" className="font-semibold text-[#c23900] underline ml-1 cursor-pointer" onClick={() => setIsAuthOpen(true)}>Sign in</button></div>}
          <main id="workspace-content" tabIndex={-1} className="flex-1 w-full max-w-[1440px] mx-auto min-w-0 px-4 sm:px-7 xl:px-10 pt-6 sm:pt-8 pb-28 lg:pb-12">
            <WorkspaceSections activeTab={activeTab} onSelectTab={navigate}/>
            <PageBoundary key={activeTab}><Suspense fallback={<PageLoading/>}>
            {activeTab === 'home' && <HomeDashboard reminderCount={reminders.length} state={state as any} onOpenCompliance={()=>{setNewTripRequest(0);setTravelStart('visas');setActiveTab('travel');window.scrollTo(0,0);}} onOpenNewTrip={()=>{setTravelStart('trips');setNewTripRequest(n=>n+1);setActiveTab('travel');window.scrollTo(0,0);}} onNavigateTab={navigate} onOpenPricing={() => setIsPricingOpen(true)} onOpenOnboarding={() => setIsOnboardingOpen(true)} onToggleEventRSVP={storeState.toggleEventRSVP} onOpenCreateMeetup={() => setActiveTab('social')} />}

            {activeTab === 'travel' && <TravelTab onOpenReminders={()=>navigate('alerts')} key={travelStart+newTripRequest} initialSection={travelStart} initialAddTrip={newTripRequest>0} state={state as any} onAddTrip={handleAddTrip} onDeleteTrip={handleDeleteTrip} onAddSchengenStay={handleAddSchengenStay} onDeleteSchengenStay={handleDeleteSchengenStay} onAddExpense={handleAddExpense} onDeleteExpense={handleDeleteExpense} onUpdateTaxPresence={handleUpdateTaxPresence} onOpenPricing={() => setIsPricingOpen(true)} />}

            {activeTab === 'vault' && <DocumentVault owner={authUser?.id} onSignIn={()=>setIsAuthOpen(true)}/>}
            {activeTab === 'finance' && <FinanceTab financeController={financeController} state={state as any} onAddExpense={handleAddExpense} onDeleteExpense={handleDeleteExpense} onAddIncome={handleAddIncome} onDeleteIncome={handleDeleteIncome} onUpdateGoal={handleUpdateGoal} onAddGoal={handleAddGoal} onUpdateTaxBuffer={handleUpdateTaxBuffer} onUpdateMonthlyBudget={handleUpdateMonthlyBudget} onOpenPricing={() => setIsPricingOpen(true)} />}
            {activeTab === 'ai' && <AIConciergeTab onSignIn={()=>setIsAuthOpen(true)} state={state as any} onNavigateTab={setActiveTab} onOpenPricing={() => setIsPricingOpen(true)} isPro={billing.status?.pro===true} />}
            {activeTab === 'explore' && <ExploreTab state={state as any} onAddCityToTrip={handleAddCityToTrip} onAddTrip={handleAddTrip} onOpenPricing={() => setIsPricingOpen(true)} isPro={state.user?.isPro || false} />}
            {activeTab === 'social' && <SocialTab state={state as any} ownerId={authUser?.id} onSignIn={() => setIsAuthOpen(true)} onToggleEventRSVP={storeState.toggleEventRSVP} onAddEvent={storeState.addEvent} onSetCity={storeState.setCity} onNavigateTab={setActiveTab} />}
            {activeTab === 'me' && <AccountNavigation signedIn={!!authUser} render={section=>{
              if(section==='profile')return <div className="space-y-4"><ProfileTab state={state as any} onUpdateUser={handleUpdateUser} onOpenPricing={() => setIsPricingOpen(true)} onOpenAuth={() => authUser ? setIsOnboardingOpen(true) : setIsAuthOpen(true)} onSignOut={handleSignOut} onAddCountryVisited={code=>{if(authUser) void savePreferences({countriesVisited:[...state.user.countriesVisited,code]}).catch(()=>showToast('Could not save country. Try again.')); else storeState.addCountryVisited(code);}} onViewLanding={() => setViewMode('landing')} /><InstallPanel/></div>;
              if(section==='security'&&authUser)return <AccountSecurity/>;
              if(section==='billing'&&authUser)return <BillingPanel controller={billing} onPricing={()=>setIsPricingOpen(true)}/>;
              if(section==='legal')return <LegalCenter/>;
              if(section==='data'||section==='help'||section==='admin')return <AccountHelp section={section}/>;
              return null;
            }}/>}
            </Suspense></PageBoundary>
            {(visited.life||activeTab==='life')&&<div hidden={activeTab!=='life'}><PageBoundary><Suspense fallback={<PageLoading/>}><RelocationWorkspace ownerId={authUser?.id} onSignIn={()=>setIsAuthOpen(true)}/></Suspense></PageBoundary></div>}
            {(visited.alerts||activeTab==='alerts')&&<div hidden={activeTab!=='alerts'}><PageBoundary><Suspense fallback={<PageLoading/>}><NotificationCenter controller={reminderController} items={reminders} owner={authUser?.id} onNavigate={navigate}/></Suspense></PageBoundary></div>}
          </main>
          <Navigation activeTab={activeTab} onSelectTab={navigate} reminderCount={reminders.length} />
        </div>
      )}
      
      <Suspense fallback={null}>
        {authUser && isOnboardingOpen && <AccountSetup onClose={()=>setIsOnboardingOpen(false)} />}
        {!authUser && isOnboardingOpen && <OnboardingModal isOpen={isOnboardingOpen} onClose={() => setIsOnboardingOpen(false)} onComplete={() => { setIsOnboardingOpen(false); storeState.setHasCompletedOnboarding(true); }} state={state as any} onUpdateUser={updated=>{void handleUpdateUser(updated);}} onSetCity={storeState.setCity} onAddEvent={storeState.addEvent} />}
        {isPricingOpen && <PricingModal isOpen={isPricingOpen} onClose={() => setIsPricingOpen(false)} user={state.user} onUpgradePro={handleUpgradePro} />}
        {isAuthOpen && <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} currentUser={state.user} onSignIn={handleSignIn} />}
      </Suspense>
      <OfflineIndicator />
      
      {toastMessage && (
        <div role="status" aria-live="polite" id="global-toast-notification" className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-stone-900/95 text-white text-xs font-medium px-4 py-2.5 rounded-full shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2 backdrop-blur-md border border-white/15">
          <span className="w-2 h-2 rounded-full bg-[#f54900]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
