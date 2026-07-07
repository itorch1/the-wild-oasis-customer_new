'use server';

import { revalidatePath } from 'next/cache';
import { auth, signIn, signOut } from './auth';
import { supabase } from './supabase';
import { redirect } from 'next/navigation';

export async function updateGuestAction(formData) {
   const session = await auth();
   if (!session) throw new Error('You must be logged in');

   const nationalID = formData.get('nationalID');
   if (!/^[a-zA-Z0-9]{6,12}$/.test(nationalID)) throw new Error('Please enter a valid national ID');

   const updateData = { nationalID };

   const { error } = await supabase.from('guests').update(updateData).eq('id', session.user.guestId);
   if (error) throw new Error('Guest could not be updated');

   revalidatePath('/account/profile');
}

export async function createReservationAction(bookingData, formData) {
   const session = await auth();
   if (!session) throw new Error('You must be logged in');

   const newBooking = {
      ...bookingData,
      guestId: session.user.guestId,
      numGuests: Number(formData.get('numGuests')),
      observations: formData.get('observations').slice(0, 1000),
      extrasPrice: 0,
      totalPrice: bookingData.cabinPrice,
      isPaid: false,
      hasBreakfast: false,
      status: 'unconfirmed',
   };

   const { error } = await supabase.from('bookings').insert([newBooking]);

   if (error) throw new Error('Booking could not be created');

   revalidatePath(`/cabins/${bookingData.cabinId}`);

   redirect('/cabins/thankyou');
}

export async function updateReservationAction(formData) {
   const session = await auth();
   if (!session) throw new Error('You must be logged in');

   const bookingId = formData.get('bookingId');
   const { data: booking, error: userError } = await supabase.from('bookings').select('*').eq('id', bookingId).single();
   if (booking.guestId !== session.user.guestId) throw new Error('You are not allowed to edit this booking');

   // Form validation
   const numGuests = formData.get('numGuests');
   const observations = formData.get('observations');
   if (observations.length > 1000) throw new Error('Observations should be not longer than 1000 characters');

   const updatedFields = {
      numGuests,
      observations,
   };
   const { data, error } = await supabase.from('bookings').update(updatedFields).eq('id', bookingId).select().single();

   if (error) throw new Error('Booking could not be updated');

   revalidatePath('/account/reservations', 'layout');
   redirect('/account/reservations');
}

export async function deleteReservationAction(bookingId) {
   const session = await auth();
   if (!session) throw new Error('You must be logged in');

   const { data: booking, error: userError } = await supabase.from('bookings').select('*').eq('id', bookingId).single();
   if (booking.guestId !== session.user.guestId) throw new Error('You are not allowed to delete this booking');

   const { error } = await supabase.from('bookings').delete().eq('id', bookingId);

   if (error) throw new Error('Booking could not be deleted');

   revalidatePath('/account/reservations');
}

export async function signInAction() {
   await signIn('google', { redirectTo: '/account' });
   signIn;
}

export async function signOutAction() {
   await signOut({ redirectTo: '/' });
}
