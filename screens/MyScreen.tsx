import {AnalyticsPreviewDiagnostic} from '@/components/AnalyticsPreviewDiagnostic';
import {adoptedFreeBackupKeys} from '@/lib/free/handover';
import {schoolParkAuth} from '@/lib/schoolpark/firebase';
import {EmailIdSettings} from '@/components/EmailIdSettings';
import {PersonalBackupRestore} from '@/components/PersonalBackupRestore';
import {ReferralPreparation} from '@/components/ReferralPreparation';
import {NotificationPreferences} from '@/components/NotificationPreferences';
import type {NotificationPreferences as NotificationPreferenceValue} from '@/lib/notifications/preferences';
import {PlaceExperienceDialog} from '@/components/PlaceExperienceDialog';
import type {ExperienceInput} from '@/lib/place/experience';
import type {PlaceChoice} from '@/lib/journey/model';
import {PlanCard} from '@/components/PlanCard';
import {serializeConversationState} from '@/lib/conversation/persistence';
import { PersonalDeleteDialog } from '@/components/PersonalDeleteDialog';
import { useState,useSyncExternalStore,useEffect,useRef } from 'react';
import {getSyncStatus,subscribeSyncStatus,flushSchoolParkSync} from '@/lib/schoolpark/sync';
import {buildDailyReflection,currentWeekChecks,dailyCheckins} from '@/lib/reflection/engine';
import {CHOICE_ACTION_FLOW,LIVE_DESTINATIONS} from '@/lib/features';
import { ACTIONS } from '@/data/actions';
import { generateInsights } from '@/lib/insight/engine';
import { AccountSettings } from '@/components/AccountSettings';
import { MemberInvite } from '@/components/MemberInvite';
import { CharacterNameSetting } from '@/components/CharacterNameSetting';
import { actionTitle, moodMeta, splitActiveActions } from '@/lib/today/flow';
import { LESS_EXPLAIN_KEY, applyLessExplain, readLessExplain } from '@/lib/today/display';
import type { AnalyticsEventName,CamelliaState } from '@/types';

export function MyScreen({deviceOnly=false,onIdentity,onRestoreBackup,onNotifications,onRemoveExperience,onReflectPlace,onPrepareCircle,onExplorePlaces,onShareFeeling,onRenameCharacter,onTrack,onCircles,onPlaces,state,devNight,onEditProfile,onForget,onReset,onInsight,onPrivacy,onTree,onDevNight,onComplete}:{deviceOnly?:boolean;onIdentity?:()=>void;onRestoreBackup?:(input:unknown,profileId:string)=>void;onNotifications?:(value:NotificationPreferenceValue)=>void;onRemoveExperience?:(id:string)=>void;onReflectPlace?:(input:ExperienceInput)=>void;onPrepareCircle?:(slug:string)=>void;onExplorePlaces?:()=>void;onShareFeeling?:()=>void;onRenameCharacter?:(name:string|null)=>void;onTrack?:(name:AnalyticsEventName,properties?:Record<string,string|number|boolean>)=>void;onCircles?:()=>void;onPlaces?:()=>void;state:CamelliaState;devNight:boolean;onComplete?:(id:string)=>void;onEditProfile:()=>void;onForget:(id:string)=>void;onReset:()=>void|Promise<void|{cloudDeleted:boolean}>;onInsight:(key:string,v:'correct'|'incorrect')=>void;onPrivacy:()=>void;onTree:()=>void;onDevNight:(value:boolean)=>void}) {
  const insights=generateInsights(state);
  const reflection=buildDailyReflection(state);
  const week=currentWeekChecks(dailyCheckins(state.checkins),new Date());
  const viewed=useRef(false);useEffect(()=>{if(CHOICE_ACTION_FLOW&&!viewed.current){viewed.current=true;onTrack?.('my_view');}},[onTrack]);
  const completed=state.actions.filter(action=>action.status==='completed').slice(-5).reverse();
  const exportPersonal=()=>{const {analyticsEvents: _events,...personal}=state;const url=URL.createObjectURL(new Blob([JSON.stringify({scope:'この端末のCamellia個人記録。Circle本文とPlaceのサーバー保存記録は含みません。',...serializeConversationState(personal)},null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='camellia-personal-records.json';link.click();URL.revokeObjectURL(url);};
  const sync=useSyncExternalStore(subscribeSyncStatus,getSyncStatus,getSyncStatus);
  const ownedBackups=(()=>{try{return !deviceOnly&&schoolParkAuth.currentUser?new Set(adoptedFreeBackupKeys(schoolParkAuth.currentUser.uid,localStorage)):new Set<string>();}catch{return new Set<string>();}})();
  const backups=typeof window==='undefined'?[]:Object.keys(localStorage).filter(key=>key.startsWith(`camellia-local-backup:${state.profile.id}:`)||ownedBackups.has(key));
  const exportBackups=()=>{const data=backups.map(key=>({key,data:JSON.parse(localStorage.getItem(key)||'null')}));const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='camellia-preserved-records.json';link.click();URL.revokeObjectURL(url);};
  const [experienceChoice,setExperienceChoice]=useState<PlaceChoice>();
  const [confirmDelete,setConfirmDelete]=useState(false);
  const [lessExplain,setLessExplain]=useState(readLessExplain);
  const toggleExplain=(value:boolean)=>{setLessExplain(value);try{localStorage.setItem(LESS_EXPLAIN_KEY,value?'1':'0')}catch{/* display only */}applyLessExplain(value)};
  const earlier=splitActiveActions(state.actions,new Date()).earlier;
  const [deleting,setDeleting]=useState(false);
  const [deleteError,setDeleteError]=useState('');
  const [deleteResult,setDeleteResult]=useState('');
  const deleteData=async()=>{setDeleting(true);setDeleteError('');setDeleteResult('');try{const result=await onReset();setDeleteResult(deviceOnly?'この端末のFree記録を削除しました。Camellia IDに保存済みの記録は変更していません。':result&&typeof result==='object'&&'cloudDeleted'in result&&result.cloudDeleted?'端末内と同期先のCamelliaデータを削除しました。PostHogへ送信済みの操作イベントは削除されていません。':'端末内のCamelliaデータを削除しました。ログイン中の同期先データはありません。PostHogへ送信済みの操作イベントは削除されていません。')}catch(error){const code=error instanceof Error?error.message:'';setDeleteError(code==='SIGN_IN_TO_DELETE_SYNCED_DATA'?'以前同期した記録があります。同期したCamelliaアカウントにログインしてから削除してください。':code==='OTHER_SCHOOLPARK_ACCOUNTS_HAVE_SYNCED_DATA'?'この端末の記録は別のCamelliaアカウントにも同期されています。そのアカウントへ切り替えて削除してください。':'同期データを削除できませんでした。端末内データは削除していません。通信を確認して、もう一度お試しください。');setDeleting(false);return}setDeleting(false);setConfirmDelete(false)};
  return <main className="screen my">{experienceChoice&&onReflectPlace&&<PlaceExperienceDialog choice={experienceChoice} onSave={onReflectPlace} onClose={()=>setExperienceChoice(undefined)}/>}<header><div><p className="eyebrow">私が積み重なっていく場所</p><h1>My Camellia</h1></div></header>
    {CHOICE_ACTION_FLOW&&<section className="my-choice-summary"><p>自分で選んだこと、やってみたことが、次の私につながる。</p><p className="meta">Camellia IDは無料。記録を別の端末へ引き継ぎたいときに使えます。</p>{Boolean(state.placeChoices?.length)&&<section className="panel"><h2>行ってみたい場所・体験</h2>{state.placeChoices?.slice(-8).reverse().map(p=><p key={p.id}>{p.title}{p.demo?<small> · デモの体験イメージ</small>:null}{onReflectPlace&&<button className="text-button" onClick={()=>setExperienceChoice(p)}>この体験を振り返る</button>}{!p.demo&&onPrepareCircle&&<button className="text-button" onClick={()=>onPrepareCircle(p.slug)}>Circleで伝える内容を、自分で書く</button>}</p>)}<button className="text-button" onClick={onExplorePlaces??onPlaces}>Placeを見にいく →</button></section>}</section>}
    {Boolean(state.placeExperiences?.length)&&<section className="panel"><h2>体験から、自分に残ったこと</h2>{state.placeExperiences?.filter(e=>e.status!=='removed').slice(-8).reverse().map(e=><article key={e.id}><h3>{e.placeName}</h3><small>{e.demo?'デモについての記録':e.status==='self_reported'?'本人が体験を申告した記録':'これから体験したいこと'}</small><p>{e.value==='helpful'?'心地よかった・役に立った':e.value==='okay'?'どちらともいえない':e.value==='not_for_me'?'今の自分には合わなかった':''}</p><p>{e.text}</p>{onRemoveExperience&&<button className="text-button" onClick={()=>{if(window.confirm('この振り返りを削除しますか？別に残したMemoryはMemory側で削除できます。'))onRemoveExperience(e.id);}}>この振り返りを削除する</button>}</article>)}</section>}
    {CHOICE_ACTION_FLOW&&onTrack&&<PlanCard onTrack={onTrack}/>}
    {CHOICE_ACTION_FLOW&&onShareFeeling&&<button className="secondary-button" onClick={onShareFeeling}>伝えたい気持ちを選ぶ · 共有プレビュー</button>}
    {/* Only a problem gets a line at the top; the details stay in 「アカウントと記録」. */}
    {!deviceOnly&&sync.phase==='error'&&<div className="my-alert" role="alert"><p>この端末の記録は残っています。もう一度確認すると、アカウントにも保存されます。</p><button className="text-button" onClick={()=>void flushSchoolParkSync()}>もう一度確認する</button></div>}
    <section className="panel my-recent"><h2>最近の私</h2>{reflection?<><p>{reflection.messages[0]}</p><p>{reflection.messages[1]}</p></>:<p>今日のCheckから、自分の記録が少しずつ積み重なります。</p>}<h3>今週の振り返り</h3><p>今週（月曜から）は{week.length}日分のCheckがあります。{week.length<5?'まだ分からないこともあります。':'入力した日々を、今の実感と照らしてみましょう。'}</p></section>
    <button className="my-tree-entry" onClick={onTree}><span className="tree-mini">♧</span><span><b>My Tree</b><small>人とのつながりから、自分を知る</small></span><strong>振り返る →</strong></button>
    {LIVE_DESTINATIONS.has('circle')&&onCircles&&<button className="secondary-button" onClick={onCircles}>参加中のCircleを見る →</button>}
    {LIVE_DESTINATIONS.has('place')&&onPlaces&&<button className="secondary-button" onClick={onPlaces}>保存したPlaceを見る →</button>}
    <section className="insights"><p className="eyebrow">Camelliaがあなたについて気づいたこと</p><h2>これまでの記録からの気づき</h2>{insights.length?insights.map(i=><article className="insight-card" key={i.key}><p className="eyebrow">事実</p><p>{i.fact??i.text}</p><p className="eyebrow">仮説・受け取り方</p><p>{i.hypothesis??'この記録だけで理由は決められません。'}</p><small>{i.periodStart&&i.periodEnd?`${i.periodStart}〜${i.periodEnd} · `:''}{i.sampleSize}件の記録。因果関係を示すものではありません。</small><div><button onClick={()=>onInsight(i.key,'correct')}>合ってる</button><button onClick={()=>onInsight(i.key,'incorrect')}>ちょっと違う</button></div></article>):<div className="empty"><b>まだ分からないこともたくさんあります。</b><br/>少しずつ一緒に見つけていきましょう。</div>}</section>
    {!deviceOnly&&<ReferralPreparation onTrack={onTrack}/>}{!deviceOnly&&<details className="my-profile"><summary>プロフィール</summary><section className="panel"><h2>プロフィール</h2><p>{state.profile.name}</p><button className="secondary-button" onClick={onEditProfile}>プロフィールを確認・編集する</button></section></details>}
    {onRenameCharacter&&<CharacterNameSetting value={state.profile.characterName} onSave={onRenameCharacter}/>}
    {deviceOnly?<section className="panel"><h2>この端末に残る記録</h2><p>登録せずに、このブラウザへ保存しています。保存期間を決めて自動削除はしませんが、ブラウザのデータ削除・機種変更・プライベートモード・容量不足で失われることがあります。共有端末では次に使う人から見える場合があります。</p><button className="secondary-button" onClick={onIdentity}>Camellia IDで引き継ぐ（無料）</button>{backups.some(key=>key.startsWith(`camellia-local-backup:${state.profile.id}:`))&&<button className="text-button" onClick={exportBackups}>この端末の控えをファイルに保存する</button>}</section>:<details className="account-records"><summary>アカウントと記録 <span>{sync.phase==='saved'?'保存済み':sync.phase==='error'?'確認が必要':sync.phase==='pending'?'保存中':'確認中'}</span></summary>
    <AccountSettings distinctId={state.profile.id}/><EmailIdSettings/>
    <MemberInvite onTrack={onTrack}/>
    <section className="panel"><h2>記録の保存</h2><p>{sync.phase==='saved'?'アカウントへの保存を確認しました。':sync.phase==='pending'?'端末の記録をアカウントへ保存しています。':sync.phase==='error'?'この端末の記録は残っています。アカウントへの保存は、まだ確認できていません。':'アカウントへの保存状態を確認しています。'}</p>{sync.at&&<small>最終確認：{new Date(sync.at).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})}</small>}{sync.phase==='error'&&<><p role="alert">{sync.error==='SYNC_CONFLICT'?'別端末の更新があるため、自動で上書きしていません。再読み込みして記録を確認してください。':'通信を確認して、もう一度お試しください。'}</p><button className="secondary-button" onClick={()=>void flushSchoolParkSync()}>保存をもう一度確認する</button></>}</section>
    {backups.length>0&&<section className="panel"><h2>別に残した端末の記録</h2><p>アカウントの記録を開いたときの控えが{backups.length}件あります。</p><button className="secondary-button" onClick={exportBackups}>控えをファイルに保存する</button></section>}
    </details>}
    <section><h2>Camelliaに覚えてもらったこと</h2>{(state.personalMemories??[]).filter(item=>item.status!=='removed').map(item=><article className="panel" key={item.id}><p>{item.text}</p><button className="text-button" onClick={()=>onForget(item.id)}>この一言をMemoryから外す</button></article>)}{!(state.personalMemories??[]).some(item=>item.status!=='removed')&&<p className="meta">会話で保存を選んだ一言だけが、ここに残ります。</p>}</section>
    {earlier.length>0&&<section><h2>やってみていること（以前の分）</h2><p className="meta">Todayには今日の分だけ出しています。終わっていなくても大丈夫です。</p>{earlier.map(a=><div className="history-row" key={a.id}><span>{actionTitle(a)}</span>{onComplete&&<button className="small-button" onClick={()=>onComplete(a.id)}>できた</button>}</div>)}</section>}
    <section><h2>やってみたこと</h2>{completed.length?completed.map(action=><article className="history-row" key={action.id}><span>{actionTitle(action)}</span><small>{new Date(action.completedAt??action.updatedAt).toLocaleDateString('ja-JP',{timeZone:'Asia/Tokyo'})}</small></article>):<p className="meta">やってみた小さな選択が、ここに残ります。</p>}</section>
    <section><h2>あとで見る</h2>{state.savedActions.length?state.savedActions.map(s=><div className="history-row" key={s.id}><span>{ACTIONS.find(a=>a.id===s.actionId)?.title}</span><small>{{later_today:'今日あとで',holiday:'休日に',when_free:'時間があるとき',save_only:'保存だけ'}[s.timing]}</small></div>):<p className="empty">保存した行動はありません</p>}</section>
    <section><h2>状態の履歴</h2>{state.checkins.length?[...state.checkins].reverse().map(c=><div className="history-row" key={c.id}><span><span aria-hidden="true">{moodMeta(c.mood).emoji}</span> {moodMeta(c.mood).label}{c.sleep!==undefined?` ・ 睡眠 ${c.sleep}h`:''}{c.body?` ・ 身体 ${c.body}`:''}{c.stress?` ・ ストレス ${c.stress}`:''}</span><small>{Number.isFinite(Date.parse(c.createdAt))?new Date(c.createdAt).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):''}</small></div>):<p className="empty">まだ記録がありません</p>}</section>
    <section className="safety-note"><strong>Camelliaは医療診断を行うサービスではありません。</strong><span>体調に不安がある場合は専門家へ相談してください。</span></section>
    <section className="panel display-settings"><h2>表示</h2><label className="switch-row"><input type="checkbox" checked={lessExplain} onChange={e=>toggleExplain(e.target.checked)}/> 説明を少なめにする</label><p className="meta">画面の補足の文章を減らします。あなたが選ぶ設定で、年齢などから自動では変えません。この端末だけに保存します。</p></section>
    <AnalyticsPreviewDiagnostic/><details><summary>その他</summary>{onNotifications?<NotificationPreferences value={state.profile.notificationPreferences} onSave={onNotifications}/>:<details className="my-feature-preferences"><summary>通知の設定</summary><section className="panel"><p>通知は、無料のCamellia IDで受信先を確認してから利用します。通知を設定しなくても、基本機能はそのまま使えます。</p>{onIdentity&&<button className="secondary-button" onClick={onIdentity}>Camellia IDで通知を設定する（無料）</button>}</section></details>}{onRestoreBackup&&<PersonalBackupRestore state={state} onRestore={onRestoreBackup}/>}<p className="meta">この端末の個人記録を書き出せます。会話・My Tree等を含むため、ファイルの共有に気をつけてください。Circle本文・Placeのサーバー保存記録は含みません。</p><button className="settings-link" onClick={exportPersonal}>個人記録をファイルに保存する</button><button className="settings-link" onClick={onPrivacy}>プライバシーと保存データ</button>{import.meta.env.DEV&&<label className="dev-toggle"><input type="checkbox" checked={devNight} onChange={e=>onDevNight(e.target.checked)}/> 開発用：夜の振り返りを表示</label>}<button className="danger-link" onClick={()=>setConfirmDelete(true)}>保存データを削除する</button></details>
    {deleteResult&&<output className="empty">{deleteResult}</output>}
    {confirmDelete&&<PersonalDeleteDialog busy={deleting} onCancel={()=>setConfirmDelete(false)} onConfirm={()=>void deleteData()}>{deviceOnly?<p>この端末のFree記録、会話、Memory、My Tree、振り返り、保存した選択肢を削除します。別に保存したファイル、Camellia IDの記録や契約は削除しません。</p>:<p>端末内のプロフィール、記録、会話、Memory、My Tree、私的なPlaceの振り返り、保存したPlace、今日の一枚への回答を削除します。ログイン中のCamelliaアカウントに同期済みの記録がある場合は、その記録も削除します。未ログインで過去の同期履歴が確認された場合は削除を止め、同期したアカウントへのログインを案内します。Circleの投稿・コメント・通報・運営監査、Placeの公開情報・掲載監査、運営用の管理記録・返信とPostHogへ送信済みの操作イベントは削除されません。Circleの自分の文章はCircleから削除できます。ログイン用のLINE・Googleアカウント、Plusの契約、取得済みの装飾の権利も、この操作では削除しません。Plusは現在支払い受付前ですが、この操作だけで契約を取り消すことはありません。この操作は元に戻せません。</p>}{deleteError&&<p className="auth-error" role="alert">{deleteError}</p>}</PersonalDeleteDialog>}
  </main>
}
