import HomeExpenseApp from '@/components/HomeExpenseApp';

export default function JoinPage({
  searchParams,
}: {
  searchParams: { code?: string };
}) {
  const inviteCode = typeof searchParams.code === 'string' ? searchParams.code : '';
  return <HomeExpenseApp initialInviteCode={inviteCode} />;
}
