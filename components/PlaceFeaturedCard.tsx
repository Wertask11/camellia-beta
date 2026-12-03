/* oxlint-disable next/no-img-element -- published, operator-reviewed photos only */
import { ArrowUpRight, Flower2, MapPin } from 'lucide-react';
import type { Place } from '@/lib/place/model';

type Props = {
  place: Place;
  onOpen: () => void;
  compared: boolean;
  compareDisabled: boolean;
  onCompare: (checked: boolean) => void;
};

export function PlaceFeaturedCard({ place, onOpen, compared, compareDisabled, onCompare }: Props) {
  return (
    <section className="place-featured" aria-label="正式掲載のPlace">
      <article className="place-featured-card">
        <button className="place-featured-open" onClick={onOpen} aria-label={`${place.name}の詳しい情報を見る`}>
          {place.imageUrls[0] && <img className="place-featured-photo" src={place.imageUrls[0]} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />}
          <span className="place-featured-body">
            <span className="place-featured-kicker"><Flower2 size={17} aria-hidden="true" />Camellia Place<span className="place-listing-badge">正式掲載</span></span>
            <span className="place-featured-location"><MapPin size={14} aria-hidden="true" />{place.area}<span aria-hidden="true">·</span>{place.category}</span>
            <span className="place-featured-name">{place.name}</span>
            <span className="place-featured-lead">{place.shortDescription}</span>
            {place.tags.length > 0 && <span className="place-featured-tags">{place.tags.slice(0, 3).map(tag => <span key={tag}>{tag}</span>)}</span>}
            <span className="place-featured-cta">この場所で過ごす時間を見る<ArrowUpRight size={18} aria-hidden="true" /></span>
          </span>
        </button>
        <label className="place-featured-compare"><input type="checkbox" checked={compared} disabled={compareDisabled} onChange={event => onCompare(event.target.checked)} />候補を比べる</label>
      </article>
    </section>
  );
}
