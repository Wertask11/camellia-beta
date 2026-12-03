import React from 'react';
import{createRoot}from'react-dom/client';
import{PlaceScreen}from'../screens/PlaceScreen';
import'../app/globals.css';
createRoot(document.getElementById('root')!).render(<><aside role="note">認証は合成・保存と画像配信はローカルFirestore emulator。本番データには接続しません。</aside><PlaceScreen managementOnly onBack={()=>{}} onTrack={()=>{}}/></>);
