import React, { useState } from 'react';
import {COUNTRY_OPTIONS} from '../../utils/compliance';
import {workspaceMetrics} from '../../utils/workspaceMetrics';
import {exportWorkspace} from '../../utils/workspaceExport';
import { 
  Crown, 
  Share2, 
  Settings, User, 
  Edit3, 
  MapPin, 
  Globe, 
  Plus, 
  Check, 
  X, 
  Users, 
  Plane, 
  LogOut,
  CheckCircle2,
  Download,
  Camera
} from 'lucide-react';
import { NomadUser, NomadState } from '../../types';
import { CountryFlag } from '../../components/ui/CountryFlag';

interface ProfileTabProps {
  state: NomadState;
  onUpdateUser: (updated: Partial<NomadUser>) => void | Promise<void>;
  onOpenPricing: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onAddCountryVisited: (countryCode: string) => void;
  onViewLanding?: () => void;
}

const ALL_COUNTRIES=COUNTRY_OPTIONS;

export const ProfileTab: React.FC<ProfileTabProps> = ({
  state,
  onUpdateUser,
  onOpenPricing,
  onOpenAuth,
  onSignOut,
  onAddCountryVisited,
  onViewLanding,
}) => {
  const metrics=workspaceMetrics(state);
  const [isEditing, setIsEditing] = useState(false);
  const [saving,setSaving]=useState(false);
  const [saveError,setSaveError]=useState('');
  const [editName, setEditName] = useState(state.user.name);
  const [editTag, setEditTag] = useState(state.user.tag);
  const [editProfession, setEditProfession] = useState(state.user.profession);
  const [editBio, setEditBio] = useState(state.user.bio);
  const [editAvatarUrl, setEditAvatarUrl] = useState(state.user.avatarUrl);
  const [isAddCountryOpen, setIsAddCountryOpen] = useState(false);
  const [shareSuccess, setShareSuccess] = useState(false);
  const [shareError, setShareError] = useState('');
  const [exportNotice, setExportNotice] = useState(false);

  // Sync state when modal opens
  React.useEffect(() => {
    if (isEditing) {
      setEditName(state.user.name);
      setEditTag(state.user.tag);
      setEditProfession(state.user.profession);
      setEditBio(state.user.bio);
      setEditAvatarUrl(state.user.avatarUrl);
    }
  }, [isEditing]);

  const handleExportData = () => {exportWorkspace(state);setExportNotice(true);setTimeout(()=>setExportNotice(false),2500);};

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault(); if(saving)return;setSaving(true);setSaveError('');
    try { await onUpdateUser({name:editName,tag:editTag.startsWith('@')?editTag:'@'+editTag,profession:editProfession,bio:editBio,...(state.user.id==='user-new'?{avatarUrl:editAvatarUrl}:{})});setIsEditing(false); }
    catch {setSaveError('Could not save your profile. Please retry when online.');}
    finally {setSaving(false);}
  };

  const handleShare = async () => {
    setShareError('');
    try{await navigator.clipboard.writeText(window.location.origin+'/');setShareSuccess(true);setTimeout(()=>setShareSuccess(false),1500);}
    catch{setShareError('Could not copy the app link. Copy the public address manually.');}
  };

  return (
    <div id="profile-view" className="space-y-5 max-w-4xl mx-auto">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Profile</h2>
          <p className="text-xs text-stone-500 font-normal">Profile, preferences and your data</p>
        </div>
        <div className="flex items-center gap-2">
          {state.user.isPro ? (
            <span className="px-2.5 py-1 bg-orange-50 text-orange-700 text-xs font-semibold rounded-full border border-orange-200 flex items-center gap-1">
              <Crown className="w-3 h-3 text-orange-600" strokeWidth={1.75} />
              <span>PRO</span>
            </span>
          ) : (
            <button
              onClick={onOpenPricing}
              className="px-3.5 py-1.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold rounded-full shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Crown className="w-3 h-3" strokeWidth={1.75} />
              <span>Upgrade</span>
            </button>
          )}

          <button
            onClick={handleShare}
            className="p-2 bg-white border border-stone-200/80 text-stone-600 hover:text-stone-900 rounded-full shadow-xs transition-colors cursor-pointer"
            title="Copy app link"
          >
            <Share2 className="w-4 h-4" strokeWidth={1.75} />
          </button>

          <button
            onClick={onOpenAuth}
            className="p-2 bg-white border border-stone-200/80 text-stone-600 hover:text-stone-900 rounded-full shadow-xs transition-colors cursor-pointer"
            title="Account Settings"
          >
            <Settings className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {shareSuccess && (
        <div role="status" className="p-3 bg-emerald-50 text-emerald-700 border border-emerald-200/80 rounded-xl text-xs font-semibold text-center flex items-center justify-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" strokeWidth={1.75} />
          <span>Link copied to clipboard!</span>
        </div>
      )}
      {shareError && (
        <div role="alert" className="p-3 bg-red-50 text-red-700 border border-red-200/80 rounded-xl text-xs font-semibold text-center">
          {shareError}
        </div>
      )}

      {/* Profile Hero Card */}
      <div className="bg-white rounded-xl p-6 border border-stone-200/80 shadow-xs flex flex-col items-center text-center space-y-4">
        <div className="relative">
          {state.user.avatarUrl && state.user.avatarUrl.trim() !== '' ? (
            <img
              src={state.user.avatarUrl}
              alt={state.user.name || 'Nomad'}
              referrerPolicy="no-referrer"
              className="w-24 h-24 rounded-full object-cover border-4 border-orange-500/20 shadow-sm ring-4 ring-orange-500/10 bg-stone-100"
              onError={(e) => {
                // Fallback if image fails to load
                e.currentTarget.style.display = 'none';
                e.currentTarget.parentElement?.querySelector('.avatar-fallback')?.classList.remove('hidden');
              }}
            />
          ) : null}
          
          <div className={`avatar-fallback w-24 h-24 rounded-full border-4 border-orange-500/20 shadow-sm ring-4 ring-orange-500/10 bg-stone-100 flex items-center justify-center text-stone-400 ${state.user.avatarUrl && state.user.avatarUrl.trim() !== '' ? 'hidden' : ''}`}>
            {state.user.name ? (
              <span className="text-3xl font-bold text-stone-600">{state.user.name.charAt(0).toUpperCase()}</span>
            ) : (
              <User className="w-10 h-10" strokeWidth={2} />
            )}
          </div>

          {state.user.isPro && (
            <div className="absolute -bottom-1 -right-1 bg-gradient-to-tr from-amber-500 to-orange-600 text-white p-1.5 rounded-full shadow-xs text-xs flex items-center justify-center">
              <Crown className="w-3.5 h-3.5" strokeWidth={1.75} />
            </div>
          )}
        </div>

        <div>
          <h3 className="text-xl font-semibold text-stone-900 font-display tracking-tight">
            {state.user.name || 'Digital Nomad'}
          </h3>
          {state.user.tag && <p className="text-xs font-semibold text-orange-600 mt-0.5">{state.user.tag}</p>}
          <p className="text-xs text-stone-600 font-normal mt-1">{state.user.profession || 'Explorer'}</p>
        </div>

        {/* Location and Nationality pills */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {(state.currentCity || state.currentCountry) && (
            <span className="flex items-center gap-1.5 text-xs font-medium bg-stone-100 text-stone-700 px-3 py-1 rounded-full border border-stone-200/80">
              <MapPin className="w-3.5 h-3.5 text-orange-500" strokeWidth={1.75} />
              <span>{[state.currentCity, state.currentCountry].filter(Boolean).join(', ')}</span>
            </span>
          )}
          {state.user.nationalityCode && (
            <span className="flex items-center gap-1.5 text-xs font-medium bg-stone-100 text-stone-700 px-3 py-1 rounded-full border border-stone-200/80">
              <CountryFlag code={state.user.nationalityCode} name={state.user.nationality || 'Nationality'} size="xs" />
              <span>{state.user.nationality || 'Unknown'}</span>
            </span>
          )}
        </div>

        {state.user.bio && (
          <p className="text-xs text-stone-500 max-w-md leading-relaxed font-normal">
            {state.user.bio}
          </p>
        )}

        <button
          onClick={() => setIsEditing(true)}
          className="px-4 py-2 bg-stone-100 hover:bg-stone-200/80 text-stone-800 font-semibold rounded-xl text-xs flex items-center gap-1.5 transition-colors border border-stone-200/80 cursor-pointer"
        >
          <Edit3 className="w-3.5 h-3.5 text-stone-600" strokeWidth={1.75} /> Edit Profile
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{[{label:'Countries recorded',value:state.user.countriesVisited.length},{label:'Trips recorded',value:state.trips.length},{label:'Upcoming trips',value:metrics.upcoming.length}].map(m=><div className="nd-card" key={m.label}><p className="nd-metric-label">{m.label}</p><p className="nd-metric">{m.value}</p></div>)}</div>
      <section className="nd-card space-y-3"><div className="nd-section-head"><h2>Profile completion</h2><span className="text-sm font-semibold">{metrics.complete}/{metrics.fieldCount}</span></div><div className="nd-progress"><div style={{width:metrics.complete/metrics.fieldCount*100+'%'}}/></div><p className="text-xs text-stone-600">Name, username, nationality, profession and bio.</p><button className="nd-secondary" onClick={()=>setIsEditing(true)}>Edit profile</button></section>
      <section className="nd-card flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Your plan</h3><p className="text-xs text-stone-600 mt-1">Compare the planned Free and Pro features.</p></div><button className="nd-secondary" onClick={onOpenPricing}>Compare plans</button></section>
      {/* Countries Visited / Passport Stamps */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-stone-900 font-display">Countries Visited</h4>
          <button
            onClick={() => setIsAddCountryOpen(true)}
            className="text-xs font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1 cursor-pointer"
          >
            + Add country
          </button>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
          {state.user.countriesVisited.map((code) => {
            const countryInfo = ALL_COUNTRIES.find(c => c.code === code) || { code, name: code };
            return (
              <div
                key={code}
                className="bg-white rounded-xl p-3 border border-stone-200/80 shadow-xs flex flex-col items-center text-center space-y-1.5"
              >
                <CountryFlag code={code} name={countryInfo.name} size="md" />
                <span className="text-xs font-medium text-stone-800 truncate w-full">{countryInfo.name}</span>
                <span className="text-[10px] text-stone-400 font-semibold uppercase font-display">{countryInfo.code}</span>
              </div>
            );
          })}

          <button
            onClick={() => setIsAddCountryOpen(true)}
            className="rounded-xl p-3 border-2 border-dashed border-stone-200 hover:border-orange-400 hover:bg-orange-50/20 text-stone-400 hover:text-orange-600 transition-colors flex flex-col items-center justify-center space-y-1 min-h-[86px] cursor-pointer"
          >
            <Plus className="w-5 h-5 text-orange-500" strokeWidth={1.75} />
            <span className="text-xs font-semibold">+ Add country</span>
          </button>
        </div>
      </div>

      {/* Export Feedback Notice */}
      {exportNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200/80 text-emerald-800 rounded-xl text-xs font-semibold flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" strokeWidth={1.75} />
            <span>Download requested. Check your browser downloads.</span>
          </div>
        </div>
      )}

      {/* System, Preferences & Simulation Settings */}
      <div className="bg-white rounded-xl p-5 border border-stone-200/80 shadow-xs space-y-4">
        <h4 className="text-sm font-semibold text-stone-900 font-display">App Preferences & Workspace</h4>

        <div className="space-y-2.5">
          {/* Landing Page Preview */}
          {onViewLanding && (
            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/80 flex items-center justify-between hover:bg-orange-50/50 hover:border-orange-200 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center font-semibold shrink-0">
                  <Globe className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <div>
                  <h5 className="text-xs font-semibold text-stone-900">NomadOS Landing Page</h5>
                  <p className="text-[11px] text-stone-500 font-normal">Preview marketing website & public showcases</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onViewLanding}
                className="px-3 py-1.5 bg-white border border-stone-200/80 hover:border-orange-400 text-stone-700 hover:text-orange-600 rounded-xl text-xs font-semibold transition-colors shadow-xs cursor-pointer"
              >
                View
              </button>
            </div>
          )}

          {/* Export Data Backup */}
          <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/80 flex items-center justify-between hover:bg-stone-100/60 transition-colors">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-semibold shrink-0">
                <Download className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div>
                <h5 className="text-xs font-semibold text-stone-900">Export local workspace (JSON)</h5>
                <p className="text-[11px] text-stone-500 font-normal">Export available travel and finance records, including pending local changes</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleExportData}
              className="px-3 py-1.5 bg-white border border-stone-200/80 hover:border-emerald-400 text-stone-700 hover:text-emerald-700 rounded-xl text-xs font-semibold transition-colors shadow-xs cursor-pointer"
            >
              Export
            </button>
          </div>

          {/* Switch Account / Auth Modal */}
          <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/80 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-stone-200 text-stone-700 flex items-center justify-center font-semibold shrink-0">
                <LogOut className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div>
                <h5 className="text-xs font-semibold text-stone-900">Account Session</h5>
                <p className="text-[11px] text-stone-500 font-normal">Manage your account preferences or sign out</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSignOut}
                className="px-3 py-1.5 bg-white border border-red-200/80 hover:border-red-400 text-red-600 rounded-xl text-xs font-semibold transition-colors shadow-xs cursor-pointer"
              >
                Sign Out
              </button>
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-3 py-1.5 bg-white border border-stone-200/80 hover:border-stone-400 text-stone-700 rounded-xl text-xs font-semibold transition-colors shadow-xs cursor-pointer"
              >
                {state.user.id==='user-new'?'Sign in':'Preferences'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Add Country Picker Modal */}
      {isAddCountryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-sm bg-white rounded-xl p-5 border border-stone-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-stone-900 font-display">Add Country Stamp</h4>
              <button
                onClick={() => setIsAddCountryOpen(false)}
                className="text-stone-400 hover:text-stone-700 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1">
              {ALL_COUNTRIES.map((country) => {
                const isVisited = state.user.countriesVisited.includes(country.code);
                return (
                  <button
                    key={country.code}
                    onClick={() => {
                      if (!isVisited) {
                        onAddCountryVisited(country.code);
                      }
                      setIsAddCountryOpen(false);
                    }}
                    className={`w-full p-2.5 rounded-xl flex items-center justify-between text-xs font-medium transition-colors cursor-pointer ${
                      isVisited
                        ? 'bg-stone-100 text-stone-400 cursor-default'
                        : 'hover:bg-orange-50 text-stone-800 hover:text-orange-600'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <CountryFlag code={country.code} name={country.name} size="xs" />
                      <span>{country.name}</span>
                    </div>
                    {isVisited ? (
                      <span className="flex items-center gap-1 text-[11px] text-emerald-600 font-semibold">
                        <Check className="w-3 h-3" strokeWidth={1.75} /> Visited
                      </span>
                    ) : (
                      <Plus className="w-4 h-4 text-orange-500" strokeWidth={1.75} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Edit Profile Modal */}
      {isEditing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md bg-white rounded-xl p-6 border border-stone-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-semibold text-stone-900 font-display">Edit Profile</h4>
              <button
                onClick={() => setIsEditing(false)}
                className="text-stone-400 hover:text-stone-700 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3">{saveError&&<p role="alert" className="text-xs text-red-600">{saveError}</p>}{state.user.id!=='user-new'&&<p className="text-xs text-stone-500">Profile details sync to your account. Photo uploads are not saved until private storage is verified.</p>}
              {state.user.id==='user-new'&&<div className="flex justify-center mb-4">
                <div className="relative group">
                  <input 
                    type="file" 
                    id="profile-avatar-upload" 
                    accept="image/*" 
                    className="hidden" 
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file && file.size<=2*1024*1024 && ['image/jpeg','image/png','image/webp'].includes(file.type)) {
                        const reader = new FileReader();
                        reader.onload = (event) => {
                          if (event.target?.result) {
                            setEditAvatarUrl(event.target.result as string);
                          }
                        };
                        reader.readAsDataURL(file);
                      }
                    }} 
                  />
                  <label htmlFor="profile-avatar-upload" className="cursor-pointer block relative">
                    {editAvatarUrl && editAvatarUrl.trim() !== '' ? (
                      <img
                        src={editAvatarUrl}
                        alt="Edit Avatar"
                        className="w-20 h-20 rounded-full object-cover border-2 border-orange-500/20 shadow-sm"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-full border-2 border-orange-500/20 shadow-sm bg-stone-100 flex items-center justify-center text-stone-400">
                        {editName ? (
                          <span className="text-2xl font-bold text-stone-600">{editName.charAt(0).toUpperCase()}</span>
                        ) : (
                          <User className="w-8 h-8" strokeWidth={2} />
                        )}
                      </div>
                    )}
                    <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Camera className="w-5 h-5 text-white" />
                    </div>
                  </label>
                </div>
              </div>

              }
              <div>
                <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200/80 rounded-xl text-xs font-normal text-stone-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1">
                  @Tag
                </label>
                <input
                  type="text"
                  required
                  value={editTag}
                  onChange={(e) => setEditTag(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200/80 rounded-xl text-xs font-normal text-stone-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1">
                  Profession / Title
                </label>
                <input
                  type="text"
                  value={editProfession}
                  onChange={(e) => setEditProfession(e.target.value)}
                  placeholder="e.g. Developer, Designer, Founder"
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200/80 rounded-xl text-xs font-normal text-stone-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1">
                  Bio
                </label>
                <textarea
                  rows={3}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  placeholder="Tell nomads about your adventures..."
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200/80 rounded-xl text-xs font-normal text-stone-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="submit" disabled={saving}
                  className="flex-1 py-2.5 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-xl text-xs shadow-xs cursor-pointer transition-colors"
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200/80 text-stone-700 font-semibold rounded-xl text-xs cursor-pointer transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
