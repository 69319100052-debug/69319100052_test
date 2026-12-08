import { useEffect, useState } from 'react';
import { Shield, UserCheck, Users } from 'lucide-react';
import { listAllStaff, updateStaffRoleOrStatus } from '../services/inventoryService';
import {
  formatDateTime,
  UserProfile,
  UserRole,
  UserStatus,
  Warehouse,
} from '../types/inventory';

interface StaffManagementViewProps {
  currentUser: UserProfile;
  warehouse: Warehouse | null;
}

export function StaffManagementView({
  currentUser,
  warehouse,
}: StaffManagementViewProps) {
  const [staffList, setStaffList] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  const loadStaff = async () => {
    if (currentUser.role !== 'admin') return;
    setLoading(true);
    try {
      const list = await listAllStaff(currentUser.role);
      setStaffList(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStaff();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.role]);

  const handleRoleChange = async (uid: string, role: UserRole) => {
    setUpdatingUid(uid);
    try {
      await updateStaffRoleOrStatus(uid, { role });
      await loadStaff();
    } finally {
      setUpdatingUid(null);
    }
  };

  const handleStatusChange = async (uid: string, status: UserStatus) => {
    setUpdatingUid(uid);
    try {
      await updateStaffRoleOrStatus(uid, { status });
      await loadStaff();
    } finally {
      setUpdatingUid(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Current User & Warehouse Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <UserCheck className="w-5 h-5 text-sky-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              บัญชีผู้ใช้งานปัจจุบัน
            </h3>
          </div>
          <div className="flex items-center gap-3.5">
            {currentUser.photoURL ? (
              <img
                src={currentUser.photoURL}
                alt={currentUser.displayName}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full border border-slate-200 object-cover"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-slate-900 text-white flex items-center justify-center text-sm font-semibold">
                {currentUser.displayName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">
                {currentUser.displayName}
              </p>
              <p className="text-xs font-mono text-slate-500 truncate">
                {currentUser.email}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                สิทธิ์: <strong className="text-slate-900">{currentUser.role === 'admin' ? 'ผู้ดูแลระบบ (Admin)' : 'พนักงานคลัง (Staff)'}</strong> · สถานะ:{' '}
                <span className="text-emerald-600 font-medium">
                  {currentUser.status === 'active' ? 'ใช้งานปกติ' : 'ระงับสิทธิ์'}
                </span>
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <Shield className="w-5 h-5 text-sky-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              ข้อมูลคลังสินค้าและการเชื่อมต่อ Firebase
            </h3>
          </div>
          <div className="space-y-1.5 text-xs text-slate-600">
            <p>
              ชื่อคลัง: <strong className="text-slate-900">{warehouse?.name || 'คลังสินค้ากลาง'}</strong>
            </p>
            <p>
              รหัสคลัง: <span className="font-mono text-slate-900">{warehouse?.code || 'WH-01'}</span> · ที่ตั้ง: {warehouse?.location || '-'}
            </p>
            <p>
              Firebase Project ID: <span className="font-mono text-slate-900">db-703c8</span>
            </p>
          </div>
        </div>
      </div>

      {/* Admin Staff Roster */}
      {currentUser.role === 'admin' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                รายชื่อพนักงานที่เข้าใช้งานระบบ ({staffList.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => void loadStaff()}
              className="text-xs font-medium text-sky-700 hover:underline cursor-pointer"
            >
              รีเฟรชรายชื่อ
            </button>
          </div>

          {loading ? (
            <div className="p-6 text-xs text-slate-500">กำลังโหลดรายชื่อพนักงาน...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">พนักงาน</th>
                    <th className="py-3 px-4">อีเมล (Google)</th>
                    <th className="py-3 px-4">สิทธิ์การใช้งาน</th>
                    <th className="py-3 px-4">สถานะ</th>
                    <th className="py-3 px-4">ลงทะเบียนเมื่อ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {staffList.map((staff) => (
                    <tr key={staff.uid} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {staff.displayName}
                        {staff.uid === currentUser.uid && (
                          <span className="ml-2 text-xs text-sky-700">(คุณ)</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">
                        {staff.email}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          disabled={
                            updatingUid === staff.uid || staff.uid === currentUser.uid
                          }
                          value={staff.role}
                          onChange={(e) =>
                            void handleRoleChange(staff.uid, e.target.value as UserRole)
                          }
                          className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md disabled:opacity-50"
                        >
                          <option value="staff">พนักงานคลัง (Staff)</option>
                          <option value="admin">ผู้ดูแลระบบ (Admin)</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          disabled={
                            updatingUid === staff.uid || staff.uid === currentUser.uid
                          }
                          value={staff.status}
                          onChange={(e) =>
                            void handleStatusChange(
                              staff.uid,
                              e.target.value as UserStatus
                            )
                          }
                          className={`px-2.5 py-1 text-xs border rounded-md disabled:opacity-50 ${
                            staff.status === 'active'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-rose-50 border-rose-200 text-rose-700'
                          }`}
                        >
                          <option value="active">ใช้งานปกติ</option>
                          <option value="suspended">ระงับสิทธิ์</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500">
                        {formatDateTime(staff.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-xs text-slate-600">
          สิทธิ์พนักงานคลังสามารถดูและค้นหาสินค้า สแกน Barcode/QR Code และบันทึกรับเข้า-เบิกจ่ายสินค้าแบบ Real-time ร่วมกับทีมได้ทันที หากต้องการจัดการรายชื่อพนักงาน กรุณาติดต่อผู้ดูแลระบบ
        </div>
      )}
    </div>
  );
}
