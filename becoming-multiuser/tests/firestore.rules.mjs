import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, collection, query, where, getDoc, getDocs, setDoc, updateDoc, deleteDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const test = await initializeTestEnvironment({projectId: 'demo-becoming', firestore:{rules: readFileSync('firestore.rules','utf8'), host:'127.0.0.1', port:8080}});
try {
  const a = test.authenticatedContext('userA', {email:'a@example.test',email_verified:true}).firestore();
  const b = test.authenticatedContext('userB', {email:'b@example.test',email_verified:true}).firestore();
  const guest = test.unauthenticatedContext().firestore();
  const p='users/userA', w=p+'/worlds/w1', n=w+'/nodes/n1', photo=n+'/photos/img1', r=w+'/recaps/r1';
  await assertSucceeds(setDoc(doc(a,p),{uid:'userA',displayName:'A',email:'a@example.test',photoURL:null,onboardingCompleted:false,activeWorldId:null,createdAt:serverTimestamp(),updatedAt:serverTimestamp()}));
  const batch=writeBatch(a);
  batch.set(doc(a,w), {id:'w1',ownerId:'userA',ownerName:'A',year:2027,tagline:'future',terrain:'diamond',edges:[],isDemo:false,schemaVersion:3,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
  batch.set(doc(a,n), {id:'n1',ownerId:'userA',worldId:'w1',title:'Test',mapLabel:'Test',description:'',reflection:'',accent:'aqua',achieved:false,achievedAt:null,milestones:[{id:'m1',label:'Test step',completed:false,completedAt:null}],photos:[],x:500,y:320,order:0,carryDecision:null,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
  await assertSucceeds(batch.commit());
  await assertSucceeds(updateDoc(doc(a,p), {onboardingCompleted:true,activeWorldId:'w1',updatedAt:serverTimestamp()}));
  await assertSucceeds(updateDoc(doc(a,n), {milestones:[{id:'m1',label:'Test step',completed:true,completedAt:123}],carryDecision:'carry',updatedAt:serverTimestamp()}));
  await assertSucceeds(setDoc(doc(a,photo), {ownerId:'userA', image:'data:image/jpeg;base64,AA==', createdAt:serverTimestamp()}));
  const wrapped={eraTitle:'Test year',openingLine:'Hello',themeWords:['growth'],superlativeTitle:'Steady',superlativeBody:'Test',highlightReel:[],gentleNoteForNextYear:'Keep going',letterToNextYear:'Hello',generatedAt:123};
  await assertSucceeds(updateDoc(doc(a,w),{wrapped,updatedAt:serverTimestamp()}));
  await assertSucceeds(setDoc(doc(a,r),{id:'r1',ownerId:'userA',worldId:'w1',year:2027,...wrapped,createdAt:serverTimestamp()}));
  const docs=await assertSucceeds(getDocs(query(collection(a,p+'/worlds'),where('ownerId','==','userA')))); assert.equal(docs.size,1);
  await assertSucceeds(getDoc(doc(a,photo)));
  await assertSucceeds(getDoc(doc(a,r)));
  console.log('PASS profile, world+node atomic create, progress, private photo, recap, read');
  for (const target of [p,w,n,photo,r]) {
    await assertFails(getDoc(doc(b,target)));
    await assertFails(getDoc(doc(guest,target)));
  }
  await assertFails(getDocs(query(collection(b,p+'/worlds'),where('ownerId','==','userA'))));
  await assertFails(updateDoc(doc(b,n),{title:'other',updatedAt:serverTimestamp()}));
  await assertFails(deleteDoc(doc(b,photo)));
  await assertFails(setDoc(doc(a,n+'/photos/img2'), {ownerId:'userB',image:'data:image/jpeg;base64,AA==',createdAt:serverTimestamp()}));
  console.log('PASS two users and anonymous clients cannot read or edit another account');
  await assertSucceeds(deleteDoc(doc(a,photo)));
  await assertSucceeds(deleteDoc(doc(a,r)));
  await assertSucceeds(deleteDoc(doc(a,n)));
  await assertSucceeds(deleteDoc(doc(a,w)));
  console.log('PASS owner deletion');
} finally { await test.cleanup(); }
