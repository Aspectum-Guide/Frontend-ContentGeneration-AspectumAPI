import { useCallback, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Layout from '../../../components/Layout';
import ReviewThread from './ReviewThread';
import { THREAD_LABELS } from './moderation';

/**
 * Переписка без правки: по музею (план, 3D-модель, скан — файлы от
 * партнёра) или общий вопрос. Нить музея определяется музеем и партнёром
 * (?partner=), общая — партнёром.
 */
export default function PartnerThreadPage() {
  const { type, id } = useParams();
  const [params] = useSearchParams();
  const partnerId = params.get('partner') || '';
  const [partnerName, setPartnerName] = useState('');
  const onLoaded = useCallback((data) => setPartnerName(data.partner_name || ''), []);
  return (
    <Layout>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Link to="/catalog/suppliers?threads=1" className="text-sm text-gray-500 hover:text-gray-900">
          ← Сообщения партнёров
        </Link>
        <h1 className="text-xl font-semibold text-gray-900 flex-1 min-w-0 truncate">
          {THREAD_LABELS[type] || 'Переписка'}
          {partnerName ? ` · ${partnerName}` : ''}
        </h1>
        {partnerId ? (
          <Link to={`/catalog/partners/${partnerId}`} className="text-sm text-blue-700 hover:underline">
            Карточка партнёра
          </Link>
        ) : null}
      </div>
      <div className="max-w-3xl">
        <ReviewThread
          type={type}
          id={id}
          partnerId={type === 'museum' ? partnerId : undefined}
          title="Переписка"
          onLoaded={onLoaded}
        />
      </div>
    </Layout>
  );
}
