import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, UserRound, Mail, Phone, Save, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { updateUserProfile } from '../../services/authService';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    setFirstName(user?.firstName ?? '');
    setLastName(user?.lastName ?? '');
    setPhone(user?.phone ?? '');
  }, [user]);

  const mutation = useMutation({
    mutationFn: () => updateUserProfile({ firstName: firstName.trim(), lastName: lastName.trim(), phone: phone.trim() }),
    onSuccess: (updated) => {
      updateProfile(updated);
      setSuccess('Your profile has been updated.');
      window.setTimeout(() => setSuccess(''), 3500);
    },
  });

  if (!user) return null;

  return (
    <section className="kw-shell py-10 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <div className="overflow-hidden rounded-[26px] border border-[#eee3d6] bg-white shadow-sm">
          <div className="bg-[#713b24] px-6 py-8 text-white sm:px-9">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f1d2a5] text-[#542817]"><UserRound size={27}/></div>
              <div><p className="text-xs font-bold uppercase tracking-[.18em] text-[#e9bd83]">Your KwaMadhe account</p><h1 className="mt-1 font-serif text-3xl font-bold">{user.firstName} {user.lastName}</h1><p className="mt-1 text-sm text-white/65">Manage your personal details.</p></div>
            </div>
          </div>
          <form onSubmit={(event) => { event.preventDefault(); setSuccess(''); mutation.mutate(); }} className="space-y-6 p-6 sm:p-9">
            {success && <p role="status" className="flex items-center gap-2 rounded-xl bg-[#edf7ee] px-4 py-3 text-sm font-semibold text-[#317344]"><CheckCircle2 size={17}/>{success}</p>}
            {mutation.isError && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{mutation.error instanceof Error ? mutation.error.message : 'Unable to update your profile. Please try again.'}</p>}
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block"><span className="mb-2 block text-sm font-bold text-[#5a493a]">First name</span><input required maxLength={50} value={firstName} onChange={(e) => setFirstName(e.target.value)} className="kw-input w-full px-4 py-3 text-sm"/></label>
              <label className="block"><span className="mb-2 block text-sm font-bold text-[#5a493a]">Last name</span><input required maxLength={50} value={lastName} onChange={(e) => setLastName(e.target.value)} className="kw-input w-full px-4 py-3 text-sm"/></label>
            </div>
            <label className="block"><span className="mb-2 flex items-center gap-2 text-sm font-bold text-[#5a493a]"><Mail size={15}/> Email address</span><input value={user.email} readOnly className="kw-input w-full cursor-not-allowed bg-[#f7f3ed] px-4 py-3 text-sm text-[#8b8074]"/><span className="mt-1.5 block text-xs text-[#9a8b7b]">Email address is used for sign-in and cannot be changed here.</span></label>
            <label className="block"><span className="mb-2 flex items-center gap-2 text-sm font-bold text-[#5a493a]"><Phone size={15}/> Phone number</span><input required type="tel" pattern="\+?[0-9]{9,15}" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+2547…" className="kw-input w-full px-4 py-3 text-sm"/></label>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#f0e8de] pt-5">
              <span className="flex items-center gap-2 text-xs text-[#8a7d70]"><ShieldCheck size={15}/> Your account details are private.</span>
              <button type="submit" disabled={mutation.isPending || !firstName.trim() || !lastName.trim() || !phone.trim()} className="inline-flex items-center gap-2 rounded-full bg-[#713b24] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#542817] disabled:opacity-50"><Save size={16}/>{mutation.isPending ? 'Saving…' : 'Save changes'}</button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
