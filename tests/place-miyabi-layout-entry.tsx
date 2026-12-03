import React from 'react';
import{createRoot}from'react-dom/client';
import{PlaceScreen}from'../screens/PlaceScreen';
import'../app/globals.css';
createRoot(document.getElementById('root')!).render(<><aside role="note">ローカルの運営下書き確認：認証・保存は合成です。本番登録・公開は行いません。</aside><PlaceScreen managementOnly onBack={()=>{}} onTrack={name=>window.miyabiFixture.events.push(name)}/></>);
