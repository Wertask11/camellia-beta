import {managedPhotoId} from './photo-model.js';
import { FieldPath, type Firestore, type Transaction } from 'firebase-admin/firestore';
import { SERVER_ROOT } from '../server/admin.js';
import { validatePlace, validSlug, type Place } from './model.js';
export class PlaceError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}
export type PlaceOperator = { uid: string; operator: boolean; managedSlugs?:string[] };
const permit = (identity: PlaceOperator,slug?:string) => {
  if (!identity.operator && !(slug?identity.managedSlugs?.includes(slug):identity.managedSlugs?.length)) throw new PlaceError(403, 'OPERATOR_REQUIRED');
};
export class PlaceService {
  constructor(private db: Firestore) {}
  private places() {
    return this.db.collection(`${SERVER_ROOT}/places`);
  }
  private project(id: string, data: Record<string, unknown>): Place {
    const safe = validatePlace(data);
    return {
      ...safe,
      ...(data.reviewVersion===2&&typeof data.verifiedAt==='string'?{informationCheckedAt:data.verifiedAt}:{}),
      id,
      status: data.status as Place['status'],
      createdAt: String(data.createdAt),
      updatedAt: String(data.updatedAt),
      ...(typeof data.publishedAt === 'string'
        ? { publishedAt: data.publishedAt }
        : {}),
    };
  }
  async list(cursor?: string, operator?: PlaceOperator) {
    if (operator) permit(operator);
    if (cursor && !validSlug(cursor))
      throw new PlaceError(400, 'INVALID_PLACE');
    if(operator&&!operator.operator){const slugs=[...(operator.managedSlugs??[])].sort().filter(slug=>!cursor||slug>cursor);const records=slugs.length?await this.db.getAll(...slugs.slice(0,20).map(slug=>this.places().doc(slug))):[];return {places:records.filter(d=>d.exists).map(d=>this.project(d.id,d.data()!)),nextCursor:slugs.length>20?slugs[19]:undefined};}
    let query = operator
      ? this.places().orderBy('slug')
      // Document id == slug. Ordering by id needs no composite index (production has no places(status,slug) index).
      : this.places().where('status', '==', 'published').orderBy(FieldPath.documentId());
    if (cursor) query = query.startAfter(cursor);
    const records = await query.limit(21).get();
    return {
      places: records.docs
        .slice(0, 20)
        .map((d) => this.project(d.id, d.data())),
      nextCursor: records.docs.length > 20 ? records.docs[19].id : undefined,
    };
  }
  async detail(slug: string, operator?: PlaceOperator) {
    if (operator) permit(operator,slug);
    if (!validSlug(slug)) throw new PlaceError(400, 'INVALID_PLACE');
    const record = await this.places().doc(slug).get();
    if (!record.exists || (!operator && record.data()?.status !== 'published'))
      throw new PlaceError(404, 'NOT_FOUND');
    return this.project(record.id, record.data()!);
  }
  private saves(uid: string) {
    return this.db.collection(`camellia_users/${uid}/place_saves`);
  }
  async withSaved(places: Place[], uid?: string) {
    if (!uid || !places.length) return places;
    const marks = await this.db.getAll(
      ...places.map((place) => this.saves(uid).doc(place.slug)),
    );
    return places.map((place, index) => ({
      ...place,
      saved: marks[index].data()?.saved === true,
    }));
  }
  async saved(uid: string, cursor?: string) {
    if (cursor && !validSlug(cursor))
      throw new PlaceError(400, 'INVALID_PLACE');
    let query = this.saves(uid)
      .where('saved', '==', true)
      .orderBy(FieldPath.documentId())
      .limit(21);
    if (cursor) query = query.startAfter(cursor);
    const records = await query.get();
    const docs = records.docs.slice(0, 20);
    const places = docs.length
      ? await this.db.getAll(...docs.map((d) => this.places().doc(d.id)))
      : [];
    return {
      places: places
        .filter((d) => d.exists && d.data()?.status === 'published')
        .map((d) => ({ ...this.project(d.id, d.data()!), saved: true })),
      nextCursor: records.docs.length > 20 ? docs[19].id : undefined,
    };
  }
  async bookmark(uid: string, slug: unknown, saved: unknown) {
    if (!validSlug(slug) || typeof saved !== 'boolean')
      throw new PlaceError(400, 'INVALID_PLACE');
    await this.db.runTransaction(async (tx) => {
      if (saved) {
        const place = await tx.get(this.places().doc(slug));
        if (place.data()?.status !== 'published')
          throw new PlaceError(404, 'NOT_FOUND');
      }
      tx.set(this.saves(uid).doc(slug), {
        slug,
        saved,
        updatedAt: new Date().toISOString(),
      });
    });
    return { saved };
  }
  async change(
    identity: PlaceOperator,
    operation: unknown,
    body: Record<string, unknown>,
    beforeCreate?: (tx: Transaction) => Promise<void>,
  ) {
    permit(identity);
    const input =
      body.place && typeof body.place === 'object' && !Array.isArray(body.place)
        ? (body.place as Record<string, unknown>)
        : {};
    const slug = operation === 'save' ? input.slug : body.slug;
    if (!validSlug(slug)) throw new PlaceError(400, 'INVALID_PLACE');
    permit(identity,slug);if(operation==='publish'&&!identity.operator)throw new PlaceError(403,'OPERATOR_REQUIRED');
    const ref = this.places().doc(slug);
    await this.db.runTransaction(async (tx) => {
      const previous = await tx.get(ref),
        data = previous.data();
      const now = new Date().toISOString();
      if(operation==='save'&&(body.expectedUpdatedAt===null&&previous.exists||typeof body.expectedUpdatedAt==='string'&&body.expectedUpdatedAt!==data?.updatedAt))throw new PlaceError(409,'INVALID_TRANSITION');
      if (operation === 'save') {
        let safe;
        try {
          safe = validatePlace(input);
        } catch {
          throw new PlaceError(400, 'INVALID_PLACE');
        }
        for(const url of safe.imageUrls){
          let id;try{id=managedPhotoId(url,slug);}catch{throw new PlaceError(400,'INVALID_PHOTO');}
          if(id){const asset=await tx.get(ref.collection('photos').doc(id));if(asset.data()?.state!=='ready'||asset.data()?.url!==url)throw new PlaceError(409,'PHOTO_CONFLICT');}
        }
        if (!previous.exists && beforeCreate) await beforeCreate(tx);
        tx.set(ref, {
          ...safe,
          status: 'draft',
          createdAt: data?.createdAt ?? now,
          updatedAt: now,
        });
      } else {
        if (!previous.exists) throw new PlaceError(404, 'NOT_FOUND');
        if (operation === 'submit' && data?.status === 'draft')
          tx.update(ref, { status: 'review', updatedAt: now });
        else if (operation === 'publish' && data?.status === 'review') {
          const review=body.review&&typeof body.review==='object'?body.review as Record<string,unknown>:{};
          if(data?.listingType==='introduction'){
            // Introduction listings use only public information: confirm it exists, the details, and where they came from.
            const source=typeof review.sourceEvidence==='string'?review.sourceEvidence.trim():'';
            if(body.verified!==true||review.realConfirmed!==true||review.detailsConfirmed!==true||!source||source.length>300||!data?.officialUrl||!data?.address||!data?.openingHours||data?.imageUrls?.length||data?.partnerStatus==='partner'||data?.sponsored===true||data?.specialOffer||data?.benefits?.length)
              throw new PlaceError(400,'REVIEW_REQUIRED');
            const kept={listingType:'introduction',realConfirmed:true,detailsConfirmed:true,sourceEvidence:source};
            tx.update(ref,{status:'published',publishedAt:now,updatedAt:now,verifiedAt:now,reviewVersion:2,review:kept});
            tx.set(this.db.collection(`${SERVER_ROOT}/place_audit`).doc(),{operatorUid:identity.uid,slug,operation,createdAt:now,verified:true,partnerConfirmed:false,before:validatePlace(data),review:kept,after:{...validatePlace(data),status:'published'}});
            return;
          }
          if (
            body.verified !== true || !['realConfirmed','listingPermission','photoPermission','detailsConfirmed'].every(key=>review[key]===true) || !['listingEvidence','photoEvidence'].every(key=>typeof review[key]==='string'&&(review[key] as string).trim().length>0&&(review[key] as string).length<=300) || !data?.experience || !data?.services?.length || !data?.priceRange || !data?.openingHours || (!data?.bookingUrl&&!data?.contactUrl&&!data?.phone&&!data?.officialUrl) ||
            !data?.officialUrl ||
            !data?.address ||
            !data?.imageUrls?.length ||
            (data?.partnerStatus === 'partner' &&
              body.partnerConfirmed !== true)
          )
            throw new PlaceError(400, 'REVIEW_REQUIRED');
          tx.update(ref, {
            status: 'published',
            publishedAt: now,
            updatedAt: now,
            verifiedAt: now,
            reviewVersion:2,
            review: {realConfirmed:true,listingPermission:true,photoPermission:true,detailsConfirmed:true,listingEvidence:review.listingEvidence,photoEvidence:review.photoEvidence},
          });
        } else if (operation === 'suspend' && data?.status === 'published')
          tx.update(ref, { status: 'suspended', updatedAt: now });
        else throw new PlaceError(409, 'INVALID_TRANSITION');
      }
      tx.set(this.db.collection(`${SERVER_ROOT}/place_audit`).doc(), {
        operatorUid: identity.uid,
        slug,
        operation,
        createdAt: now,
        verified: body.verified === true,
        partnerConfirmed: body.partnerConfirmed === true,
        before: data?validatePlace(data):null,
        ...(operation==='publish'?{review:{realConfirmed:true,listingPermission:true,photoPermission:true,detailsConfirmed:true,listingEvidence:(body.review as Record<string,unknown>).listingEvidence,photoEvidence:(body.review as Record<string,unknown>).photoEvidence}}:{}),
        after: operation==='save'?validatePlace(input):{...validatePlace(data!),status:operation==='publish'?'published':operation==='submit'?'review':'suspended'},
      });
    });
    return { ok: true };
  }
}
