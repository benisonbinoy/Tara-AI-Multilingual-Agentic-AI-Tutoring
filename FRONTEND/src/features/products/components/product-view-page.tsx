import { fakeProducts, AITutor } from '@/constants/mock-api';
import { notFound } from 'next/navigation';
import ProductForm from './product-form';

type TTutorViewPageProps = {
  productId: string;
};

export default async function ProductViewPage({
  productId
}: TTutorViewPageProps) {
  let tutor = null;
  let pageTitle = 'Create New AI Tutor';

  if (productId !== 'new') {
    const data = await fakeProducts.getTutorById(Number(productId));
    tutor = data.product as AITutor;
    if (!tutor) {
      notFound();
    }
    pageTitle = `Edit AI Tutor`;
  }

  return <ProductForm initialData={tutor} pageTitle={pageTitle} />;
}
