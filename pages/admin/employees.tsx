import React, { useMemo, useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import styles from '../../styles/adminEmployees.module.css'
import AdminSidebar from '../../components/AdminSidebar'
import {
  loadEmployees,
  addEmployee,
  updateEmployee,
  deleteEmployee
} from '@/lib/api'

type Employee = {
  id: string
  name: string
  role?: string
  email?: string
  startDate?: string
  salary?: string
  avatar?: string
  phone?: string
  gender?: string
}

const EmployeesPage: React.FC = () => {
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({})
  const router = useRouter()

  // load from API; start empty until data arrives
  const [localEmployees, setLocalEmployees] = useState<Employee[]>([])
  const [isAdding, setIsAdding] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({
    id: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    gender: '',
    role: '',
    startDate: '',
    salary: ''
  })

  const roles = useMemo(() => {
    const r = new Set<string>()
    localEmployees.forEach((e) => e.role && r.add(e.role))
    return ['all', ...Array.from(r)]
  }, [localEmployees])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return localEmployees.filter((e) => {
      if (roleFilter !== 'all' && e.role !== roleFilter) return false
      if (!q) return true
      return (
        (e.name || '').toLowerCase().includes(q) ||
        (e.id || '').toLowerCase().includes(q) ||
        (e.email || '').toLowerCase().includes(q)
      )
    })
  }, [localEmployees, query, roleFilter])

  const allVisibleSelected = filtered.length > 0 && filtered.every((e) => !!selectedIds[e.id])

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      const next = { ...selectedIds }
      filtered.forEach((e) => delete next[e.id])
      setSelectedIds(next)
    } else {
      const next = { ...selectedIds }
      filtered.forEach((e) => (next[e.id] = true))
      setSelectedIds(next)
    }
  }

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const totalEmployees = localEmployees.length

  const avgSalary = useMemo(() => {
    const salaries = localEmployees
      .map(e => {
        if (!e.salary) return 0
        const num = parseFloat(e.salary.toString().replace(/,/g, ''))
        return isNaN(num) ? 0 : num
      })
      .filter(s => s > 0)
    if (salaries.length === 0) return 0
    const sum = salaries.reduce((a, b) => a + b, 0)
    return sum / salaries.length
  }, [localEmployees])

  const totalAbsences = useMemo(() => 0, [localEmployees]) // placeholder

  // load employees from API on mount; on failure, keep bundled data
  useEffect(() => {
    let mounted = true
    loadEmployees()
      .then((data) => {
        if (!mounted) return
        if (Array.isArray(data) && data.length) setLocalEmployees(data as Employee[])
      })
      .catch((err) => {
        console.error('Failed to load employees from API, using bundled data', err)
      })
    return () => { mounted = false }
  }, [])

  return (
    <div className={styles.container}>
      <AdminSidebar />

      <main className={styles.main}>
        <header className={styles.header}>
          <h1>พนักงาน</h1>
          <p className={styles.subtitle}>ดูข้อมูลและจัดการพนักงาน</p>
        </header>

        <div className={styles.topRow}>
          <div className={styles.statCard}>
            <div className={styles.statIcon}>👥</div>
            <div className={styles.statLabel}>จำนวนพนักงาน</div>
            <div className={styles.statValue}>{totalEmployees}</div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statIcon}>฿</div>
            <div className={styles.statLabel}>เงินเดือนโดยเฉลี่ย</div>
            <div className={styles.statValue}>
              {avgSalary.toLocaleString('th-TH', { style: 'currency', currency: 'THB', maximumFractionDigits: 0 })}
            </div>
          </div>

          <button className={styles.addButton} onClick={() => setIsAdding(true)}>+ เพิ่มพนักงาน</button>
          <button
            className={styles.deleteButton}
            onClick={async () => {
              const ids = Object.keys(selectedIds).filter(id => selectedIds[id])
              if (!ids.length) return
              if (!confirm(`ลบ ${ids.length} รายการ?`)) return
              try {
                // call API helper per id
                await Promise.all(ids.map(id => deleteEmployee(id)))
                setLocalEmployees(prev => prev.filter(e => !ids.includes(e.id)))
                setSelectedIds({})
              } catch (err: any) {
                console.error(err)
                alert(`เกิดข้อผิดพลาดในการลบ: ${err?.message || String(err)}`)
              }
            }}
            disabled={Object.keys(selectedIds).filter((id) => selectedIds[id]).length === 0}
          >
            ลบ
          </button>
        </div>

        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>รายชื่อพนักงาน</div>
            <div className={styles.panelControls}>
              <div className={styles.filterBar}>
                <div className={styles.searchWrap}>
                  <input
                    placeholder="ค้นหาชื่อ, ID หรืออีเมล"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className={styles.searchInput}
                  />
                </div>
                <div className={styles.roleFilter}>
                  <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                    {roles.map((r) => (
                      <option key={r} value={r}>{r === 'all' ? 'ทั้งหมด' : r}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className={styles.tablePanel}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      className={styles.checkbox}
                    />
                  </th>
                  <th>ชื่อ</th>
                  <th>ID</th>
                  <th>อีเมล</th>
                  <th>ตำแหน่ง</th>
                  <th>วันเริ่มทำงาน</th>
                  <th>เงินเดือน</th>
                  <th>จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((e) => (
                  <tr key={e.id} className={styles.tableRow}>
                    <td>
                      <input
                        type="checkbox"
                        checked={!!selectedIds[e.id]}
                        onChange={() => toggleRow(e.id)}
                        className={styles.checkbox}
                      />
                    </td>
                    <td className={styles.nameCell}><div className={styles.nameText}>{e.name}</div></td>
                    <td>{e.id}</td>
                    <td>{e.email || '-'}</td>
                    <td>{e.role || '-'}</td>
                    <td>{e.startDate || '-'}</td>
                    <td>{e.salary || '-'}</td>
                    <td>
                      <button
                        className={styles.editButton}
                        onClick={() => {
                          // populate form from employee
                          const parts = (e.name || '').trim().split(/\s+/)
                          const lastName = parts.length > 1 ? parts[parts.length - 1] : ''
                          const firstName = parts.length > 1 ? parts.slice(0, parts.length - 1).join(' ') : parts[0] || ''
                          setForm({
                            id: e.id || '',
                            firstName: firstName || '',
                            lastName: lastName || '',
                            email: e.email || '',
                            phone: e.phone || '',
                            gender: e.gender || '',
                            role: e.role || '',
                            startDate: e.startDate || '',
                            salary: e.salary || ''
                          })
                          setEditingId(e.id)
                          setIsEditing(true)
                        }}
                      >
                        แก้ไข
                      </button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={8} style={{ padding: 20, textAlign: 'center' }}>
                      ไม่พบข้อมูล
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
        {(isAdding || isEditing) && (
          <div className={styles.modalBackdrop}>
            <div className={styles.modal}>
              <h2>{isEditing ? 'แก้ไขพนักงาน' : 'เพิ่มพนักงาน'}</h2>
              <div className={styles.formRow}>
                <label>ID</label>
                <input
                  value={form.id}
                  onChange={(e) => setForm({ ...form, id: e.target.value })}
                  disabled={isEditing}
                />
              </div>
              <div className={styles.formRow}>
                <label>ชื่อ</label>
                <input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
              </div>
              <div className={styles.formRow}>
                <label>นามสกุล</label>
                <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
              </div>
              <div className={styles.formRow}>
                <label>อีเมล</label>
                <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className={styles.formRow}>
                <label>หมายเลขโทรศัพท์</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className={styles.formRow}>
                <label>เพศ</label>
                <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                  <option value="">เลือก</option>
                  <option value="male">ชาย</option>
                  <option value="female">หญิง</option>
                  <option value="other">อื่นๆ</option>
                </select>
              </div>
              <div className={styles.formRow}>
                <label>ตำแหน่ง</label>
                <input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} />
              </div>
              <div className={styles.formRow}>
                <label>วันเริ่มทำงาน</label>
                <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
              </div>
              <div className={styles.formRow}>
                <label>เงินเดือน</label>
                <input value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} placeholder="เช่น 15000" />
              </div>

              <div className={styles.modalActions}>
                <button
                  onClick={async () => {
                    if (!form.id || !form.firstName || !form.lastName) {
                      alert('กรุณากรอก ID, ชื่อ และนามสกุล')
                      return
                    }
                    const body = {
                      id: form.id,
                      name: `${form.firstName} ${form.lastName}`,
                      email: form.email,
                      phone: form.phone,
                      gender: form.gender,
                      role: form.role,
                      startDate: form.startDate,
                      salary: form.salary
                    }

                    if (isEditing) {
                      try {
                        const idToUpdate = editingId || form.id
                        const updated = await updateEmployee(idToUpdate, body)
                        setLocalEmployees(prev => prev.map(p => (p.id === idToUpdate ? updated : p)))
                        setIsEditing(false)
                        setEditingId(null)
                        setForm({ id: '', firstName: '', lastName: '', email: '', phone: '', gender: '', role: '', startDate: '', salary: '' })
                      } catch (err: any) {
                        console.error(err)
                        alert(`เกิดข้อผิดพลาด: ${err?.message || String(err)}`)
                      }
                    } else {
                      // adding
                      try {
                        const newEmp = await addEmployee(body)
                        setLocalEmployees(prev => [newEmp, ...prev])
                        setIsAdding(false)
                        setForm({ id: '', firstName: '', lastName: '', email: '', phone: '', gender: '', role: '', startDate: '', salary: '' })
                      } catch (err: any) {
                        console.error(err)
                        alert(err?.message || 'เกิดข้อผิดพลาด')
                      }
                    }
                  }}
                >
                  บันทึก
                </button>
                <button onClick={() => {
                  setIsAdding(false)
                  setIsEditing(false)
                  setEditingId(null)
                }}>ยกเลิก</button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

export default EmployeesPage