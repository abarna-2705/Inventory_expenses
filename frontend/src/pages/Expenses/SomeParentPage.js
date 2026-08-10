// wherever you currently render <SheetExpenses />
import { useAuth } from '../../context/AuthContext'; // ← use whatever your app actually has
import SheetExpenses from './SheetExpenses';


function SomeParentPage() {
  const { user, loading } = useAuth(); // add a loading flag if your context has one

  if (loading || !user) {
    return <div className="p-6 text-sm text-gray-500">Loading...</div>;
  }

  return (
    <SheetExpenses
      currentUser={{
        id: user.id,
        name: `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim(),
        department: user.department,
        role: user.role,
      }}
    />
  );
}