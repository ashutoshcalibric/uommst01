/*
============================================================
WIREFRAME TRACEABILITY MAP — UOMMST01 v1.3
============================================================
Screen ID          | Component Function        | FRs Covered                    | BRs Covered
-------------------|---------------------------|--------------------------------|------------------
SCR-UOM-01         | UOM List & Grid           | FR-02.1, FR-02.2, FR-02.3,    | BR-UOM-001, 005,
                   |                           | FR-02.4, FR-02.6, FR-05.1     | 007, 011, 012
SCR-UOM-02         | Seed Review Panel         | FR-02.1, FR-02.5, FR-02.6     | BR-UOM-011, 013
SCR-UOM-03         | Create PACKAGING Modal    | FR-03.2, FR-03.3, FR-03.4     | BR-UOM-012, VR-001
SCR-UOM-04         | UOM Detail View           | FR-05.2, FR-02.2, FR-02.3     | BR-UOM-010
SCR-UOM-05         | Deactivation Modal        | FR-04.1, FR-04.2, FR-04.4     | BR-UOM-007, 008
SCR-UOM-06         | Base Standards Summary    | FR-05.5                        | BR-UOM-001

Nav Flow Reference: UOMMST01-Navigation-Flow_v1_2.mermaid
FS Reference:       FS-UOMMST01-UOMDefinition v1.3
BRD Reference:      BRD Section A v1.4 (BRD-01: UOMMST01)
============================================================
*/

import React, { useState, useEffect } from "react";
import axios from "axios";

// API Configuration
const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:3000/api/v1";

// === SEED DATA (Section 7.3 of FS) ===
const seedData = [
  { code: "EA", name: "Each", class: "COUNT", factor: "1.0", precision: 0, base: true, status: "DRAFT" },
  { code: "PR", name: "Pair", class: "COUNT", factor: "2.0", precision: 0, base: false, status: "DRAFT" },
  { code: "DZ", name: "Dozen", class: "COUNT", factor: "12.0", precision: 0, base: false, status: "DRAFT" },
  { code: "KGM", name: "Kilogram", class: "WEIGHT", factor: "1.0", precision: 3, base: true, status: "DRAFT" },
  { code: "GRM", name: "Gram", class: "WEIGHT", factor: "0.001", precision: 3, base: false, status: "DRAFT" },
  { code: "MGM", name: "Milligram", class: "WEIGHT", factor: "0.000001", precision: 3, base: false, status: "DRAFT" },
  { code: "QTL", name: "Quintal", class: "WEIGHT", factor: "100.0", precision: 2, base: false, status: "DRAFT" },
  { code: "TNE", name: "Tonne", class: "WEIGHT", factor: "1000.0", precision: 3, base: false, status: "DRAFT" },
  { code: "LBR", name: "Pound", class: "WEIGHT", factor: "0.453592", precision: 3, base: false, status: "DRAFT" },
  { code: "OZA", name: "Ounce", class: "WEIGHT", factor: "0.0283495", precision: 3, base: false, status: "DRAFT" },
  { code: "LTR", name: "Litre", class: "VOLUME", factor: "1.0", precision: 3, base: true, status: "DRAFT" },
  { code: "MLT", name: "Millilitre", class: "VOLUME", factor: "0.001", precision: 3, base: false, status: "DRAFT" },
  { code: "KLT", name: "Kilolitre", class: "VOLUME", factor: "1000.0", precision: 3, base: false, status: "DRAFT" },
  { code: "GLI", name: "Gallon (US)", class: "VOLUME", factor: "3.78541", precision: 3, base: false, status: "DRAFT" },
  { code: "FLO", name: "Fluid Ounce", class: "VOLUME", factor: "0.0295735", precision: 3, base: false, status: "DRAFT" },
  { code: "MTR", name: "Metre", class: "LENGTH", factor: "1.0", precision: 2, base: true, status: "DRAFT" },
  { code: "CMT", name: "Centimetre", class: "LENGTH", factor: "0.01", precision: 2, base: false, status: "DRAFT" },
  { code: "MMT", name: "Millimetre", class: "LENGTH", factor: "0.001", precision: 2, base: false, status: "DRAFT" },
  { code: "KMT", name: "Kilometre", class: "LENGTH", factor: "1000.0", precision: 2, base: false, status: "DRAFT" },
  { code: "INH", name: "Inch", class: "LENGTH", factor: "0.0254", precision: 2, base: false, status: "DRAFT" },
  { code: "FOT", name: "Foot", class: "LENGTH", factor: "0.3048", precision: 2, base: false, status: "DRAFT" },
  { code: "CS", name: "Case", class: "PACKAGING", factor: "NULL", precision: 0, base: false, status: "DRAFT" },
  { code: "CTN", name: "Carton", class: "PACKAGING", factor: "NULL", precision: 0, base: false, status: "DRAFT" },
  { code: "BX", name: "Box", class: "PACKAGING", factor: "NULL", precision: 0, base: false, status: "DRAFT" },
  { code: "INP", name: "Inner Pack", class: "PACKAGING", factor: "NULL", precision: 0, base: false, status: "DRAFT" },
  { code: "PF", name: "Pallet Full", class: "PACKAGING", factor: "NULL", precision: 0, base: false, status: "DRAFT" },
  { code: "SET", name: "Set", class: "PACKAGING", factor: "NULL", precision: 0, base: false, status: "DRAFT" },
];

// Mock downstream refs for deactivation check (FR-04.1)
const mockDependencies = {
  "EA": { skus: 45, packConfigs: 12, inventory: 8, orders: 3 },
  "KGM": { skus: 22, packConfigs: 0, inventory: 15, orders: 1 },
  "CS": { skus: 0, packConfigs: 38, inventory: 20, orders: 5 },
  "OZA": { skus: 0, packConfigs: 0, inventory: 0, orders: 0 },
};

const allClasses = ["ALL", "COUNT", "WEIGHT", "VOLUME", "LENGTH", "PACKAGING"];
const lockedClasses = ["COUNT", "WEIGHT", "VOLUME", "LENGTH"];
const statusOptions = ["ALL", "DRAFT", "ACTIVE", "INACTIVE"];
const classColors = { COUNT: "#E3F2FD", WEIGHT: "#FFF3E0", VOLUME: "#E8F5E9", LENGTH: "#F3E5F5", PACKAGING: "#FFF9C4" };
const statusColors = { DRAFT: { bg: "#FFF9C4", fg: "#F57F17" }, ACTIVE: { bg: "#C8E6C9", fg: "#2E7D32" }, INACTIVE: { bg: "#FFCDD2", fg: "#C62828" } };

// API Helper Functions
const api = {
  // GET /api/v1/uom
  getUOMs: async (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.uomClass && filters.uomClass !== "ALL") params.append('uomClass', filters.uomClass);
    if (filters.status && filters.status !== "ALL") params.append('status', filters.status);
    if (filters.search) params.append('search', filters.search);
    if (filters.page) params.append('page', filters.page);
    if (filters.limit) params.append('limit', filters.limit);
    
    try {
      const response = await axios.get(`${API_BASE_URL}/uom?${params}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching UOMs:', error);
      throw error;
    }
  },

  // POST /api/v1/uom
  createUOM: async (uomData) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/uom`, uomData);
      return response.data;
    } catch (error) {
      console.error('Error creating UOM:', error.response?.data || error.message);
      throw error.response?.data || error;
    }
  },

  // POST /api/v1/uom/:id/activate
  activateUOM: async (id) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/uom/${id}/activate`);
      return response.data;
    } catch (error) {
      console.error('Error activating UOM:', error.response?.data || error.message);
      throw error.response?.data || error;
    }
  },

  // POST /api/v1/uom/:id/deactivate
  deactivateUOM: async (id) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/uom/${id}/deactivate`);
      return response.data;
    } catch (error) {
      console.error('Error deactivating UOM:', error.response?.data || error.message);
      throw error.response?.data || error;
    }
  },

  // POST /api/v1/uom/:id/reactivate
  reactivateUOM: async (id) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/uom/${id}/reactivate`);
      return response.data;
    } catch (error) {
      console.error('Error reactivating UOM:', error.response?.data || error.message);
      throw error.response?.data || error;
    }
  },

  // POST /api/v1/uom/bulk-activate
  bulkActivateUOMs: async (uomIds) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/uom/bulk-activate`, { uomIds });
      return response.data;
    } catch (error) {
      console.error('Error bulk activating UOMs:', error.response?.data || error.message);
      throw error.response?.data || error;
    }
  },

  // GET /api/v1/uom/base-standards
  getBaseStandards: async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/uom/base-standards`);
      return response.data;
    } catch (error) {
      console.error('Error fetching base standards:', error);
      throw error;
    }
  }
};

export default function UOMWireframe() {
  const [uoms, setUoms] = useState(seedData);
  const [classTab, setClassTab] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQ, setSearchQ] = useState("");
  const [selectedCodes, setSelectedCodes] = useState([]);
  const [screen, setScreen] = useState("list"); // list | detail | baseStandards
  const [detailUom, setDetailUom] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showDeactivate, setShowDeactivate] = useState(null);
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newPrecision, setNewPrecision] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [baseStandards, setBaseStandards] = useState([]);

  // Load data from API on component mount
  useEffect(() => {
    loadUOMs();
    loadBaseStandards();
  }, []);

  const loadUOMs = async () => {
    try {
      setLoading(true);
      const filters = { uomClass: classTab, status: statusFilter, search: searchQ };
      const result = await api.getUOMs(filters);
      setUoms(result.data.map(uom => ({
        code: uom.uomCode,
        name: uom.uomName,
        class: uom.uomClass,
        factor: uom.globalFactor ? uom.globalFactor.toString() : "NULL",
        precision: uom.decimalPrecision,
        base: uom.isBaseStandard,
        status: uom.status,
        id: uom.id
      })));
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to load UOMs');
      // Fallback to seed data if API fails
      setUoms(seedData);
    } finally {
      setLoading(false);
    }
  };

  const loadBaseStandards = async () => {
    try {
      const standards = await api.getBaseStandards();
      setBaseStandards(standards);
    } catch (err) {
      console.error('Failed to load base standards:', err);
    }
  };

  // Refresh data when filters change
  useEffect(() => {
    loadUOMs();
  }, [classTab, statusFilter, searchQ]);

  const isLocked = (cls) => lockedClasses.includes(cls);
  const hasBase = (cls) => uoms.some(u => u.class === cls && u.base && u.status === "ACTIVE");
  const getBase = (cls) => uoms.find(u => u.class === cls && u.base && u.status === "ACTIVE");

  // FR-05.1: Filter by class + status + search
  const filtered = uoms.filter(u => {
    if (classTab !== "ALL" && u.class !== classTab) return false;
    if (statusFilter !== "ALL" && u.status !== statusFilter) return false;
    if (searchQ && !u.code.toLowerCase().includes(searchQ.toLowerCase()) && !u.name.toLowerCase().includes(searchQ.toLowerCase())) return false;
    return true;
  });

  const activate = async (code) => {
    const uom = uoms.find(u => u.code === code);
    if (!uom || !uom.id) return;
    
    try {
      setLoading(true);
      await api.activateUOM(uom.id);
      setUoms(prev => prev.map(u => u.code === code ? { ...u, status: "ACTIVE" } : u));
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to activate UOM');
    } finally {
      setLoading(false);
    }
  };

  const deactivate = async (code) => {
    const uom = uoms.find(u => u.code === code);
    if (!uom || !uom.id) return;
    
    try {
      setLoading(true);
      await api.deactivateUOM(uom.id);
      setUoms(prev => prev.map(u => u.code === code ? { ...u, status: "INACTIVE" } : u));
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to deactivate UOM');
      if (err.errorCode === 'ERR-UOM-004') {
        // Show dependency modal
        setShowDeactivate(uom);
      }
    } finally {
      setLoading(false);
    }
  };

  const reactivate = async (code) => {
    const uom = uoms.find(u => u.code === code);
    if (!uom || !uom.id) return;
    
    try {
      setLoading(true);
      await api.reactivateUOM(uom.id);
      setUoms(prev => prev.map(u => u.code === code ? { ...u, status: "ACTIVE" } : u));
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to reactivate UOM');
    } finally {
      setLoading(false);
    }
  };

  const toggleBase = (code, cls) => { 
    if (!hasBase(cls)) setUoms(prev => prev.map(u => u.code === code ? { ...u, base: !u.base } : u)); 
  };

  const toggleSelect = (code) => setSelectedCodes(prev => prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]);
  const selectAllFiltered = () => { 
    const codes = filtered.filter(u => u.status === "DRAFT").map(u => u.code); 
    setSelectedCodes(prev => prev.length === codes.length ? [] : codes); 
  };

  // FR-02.6: Bulk activation
  const bulkActivate = async () => {
    const draftUOMs = filtered.filter(u => selectedCodes.includes(u.code) && u.status === "DRAFT");
    const uomIds = draftUOMs.map(u => u.id).filter(Boolean);
    
    if (uomIds.length === 0) return;
    
    try {
      setLoading(true);
      const result = await api.bulkActivateUOMs(uomIds);
      
      // Update local state with successful activations
      setUoms(prev => prev.map(u => 
        result.success.includes(u.id) ? { ...u, status: "ACTIVE" } : u
      ));
      
      setSelectedCodes([]);
      setError(null);
      
      // Show success/failure summary
      if (result.failed.length > 0) {
        setError(`Bulk activation completed: ${result.success.length} succeeded, ${result.failed.length} failed`);
      }
    } catch (err) {
      setError(err.message || 'Failed to bulk activate UOMs');
    } finally {
      setLoading(false);
    }
  };

  const createPkg = async () => {
    if (!newCode || !newName) return;
    
    try {
      setLoading(true);
      const uomData = {
        uomCode: newCode.toUpperCase(),
        uomName: newName,
        uomClass: "PACKAGING",
        decimalPrecision: newPrecision
      };
      
      const result = await api.createUOM(uomData);
      setUoms(prev => [...prev, {
        code: result.uomCode,
        name: result.uomName,
        class: result.uomClass,
        factor: result.globalFactor ? result.globalFactor.toString() : "NULL",
        precision: result.decimalPrecision,
        base: result.isBaseStandard,
        status: result.status,
        id: result.id
      }]);
      
      setNewCode(""); 
      setNewName(""); 
      setNewPrecision(0); 
      setShowCreate(false);
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to create UOM');
    } finally {
      setLoading(false);
    }
  };

  const getDeps = (code) => mockDependencies[code] || { skus: 0, packConfigs: 0, inventory: 0, orders: 0 };
  const hasDeps = (code) => { const d = getDeps(code); return d.skus + d.packConfigs + d.inventory + d.orders > 0; };

  // ================================================================
  // SCR-UOM-06: Base Standards Summary — FR-05.5
  // ================================================================
  if (screen === "baseStandards") {
    return (
      <div style={{ fontFamily: "Arial", maxWidth: 1100, margin: "0 auto", padding: 20 }}>
        {/* Error Banner */}
        {error && (
          <div style={{ background: "#FFEBEE", color: "#C62828", padding: 12, marginBottom: 16, borderRadius: 4, border: "1px solid #FFCDD2" }}>
            <strong>Error:</strong> {error}
            <button onClick={() => setError(null)} style={{ float: "right", background: "none", border: "none", cursor: "pointer" }}>✕</button>
          </div>
        )}

        {/* Loading Overlay */}
        {loading && (
          <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
            <div style={{ background: "white", padding: 20, borderRadius: 8 }}>Loading...</div>
          </div>
        )}

        <div style={{ background: "#1F4E79", color: "white", padding: "16px 24px", borderRadius: "8px 8px 0 0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 20, fontWeight: "bold" }}>Base Standards Summary</div>
            <div style={{ fontSize: 12, opacity: 0.8 }}>SCR-UOM-06 | FR-05.5 | One base standard per class for reporting & analytics</div>
          </div>
          <button onClick={() => setScreen("list")} style={{ background: "rgba(255,255,255,0.2)", color: "white", border: "1px solid rgba(255,255,255,0.4)", padding: "6px 16px", borderRadius: 4, cursor: "pointer" }}>Back to List</button>
        </div>
        <div style={{ background: "white", border: "1px solid #ddd", borderTop: "none", padding: 20 }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#E8EEF4" }}>
                <th style={{ padding: 12, textAlign: "left", borderBottom: "2px solid #1F4E79" }}>Class</th>
                <th style={{ padding: 12, textAlign: "left", borderBottom: "2px solid #1F4E79" }}>Base Unit</th>
                <th style={{ padding: 12, textAlign: "left", borderBottom: "2px solid #1F4E79" }}>Name</th>
                <th style={{ padding: 12, textAlign: "center", borderBottom: "2px solid #1F4E79" }}>Precision</th>
                <th style={{ padding: 12, textAlign: "left", borderBottom: "2px solid #1F4E79" }}>Used For</th>
                <th style={{ padding: 12, textAlign: "center", borderBottom: "2px solid #1F4E79" }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {["COUNT", "WEIGHT", "VOLUME", "LENGTH"].map(cls => {
                const base = getBase(cls);
                return (
                  <tr key={cls} style={{ borderBottom: "1px solid #eee" }}>
                    <td style={{ padding: 12 }}><span style={{ background: classColors[cls], padding: "4px 12px", borderRadius: 4, fontWeight: "bold" }}>{cls}</span></td>
                    <td style={{ padding: 12, fontFamily: "monospace", fontWeight: "bold", fontSize: 16 }}>{base ? base.code : "—"}</td>
                    <td style={{ padding: 12 }}>{base ? base.name : <span style={{ color: "#E65100", fontStyle: "italic" }}>No base activated</span>}</td>
                    <td style={{ padding: 12, textAlign: "center" }}>{base ? base.precision : "—"}</td>
                    <td style={{ padding: 12, fontSize: 12, color: "#666" }}>
                      {cls === "COUNT" && "Order quantities, inventory counts"}
                      {cls === "WEIGHT" && "Catch-weight valuation, GRN reconciliation, price/kg reporting"}
                      {cls === "VOLUME" && "Liquid inventory, price/litre reporting"}
                      {cls === "LENGTH" && "Fabric/dimensional products, price/metre reporting"}
                    </td>
                    <td style={{ padding: 12, textAlign: "center" }}>
                      {base ? <span style={{ background: "#C8E6C9", color: "#2E7D32", padding: "2px 10px", borderRadius: 12, fontSize: 11, fontWeight: "bold" }}>ACTIVE</span> : <span style={{ background: "#FFCDD2", color: "#C62828", padding: "2px 10px", borderRadius: 12, fontSize: 11 }}>NOT SET</span>}
                    </td>
                  </tr>
                );
              })}
              <tr style={{ borderBottom: "1px solid #eee", background: "#FAFAFA" }}>
                <td style={{ padding: 12 }}><span style={{ background: classColors.PACKAGING, padding: "4px 12px", borderRadius: 4, fontWeight: "bold" }}>PACKAGING</span></td>
                <td colSpan={5} style={{ padding: 12, color: "#999", fontStyle: "italic" }}>N/A — PACKAGING has no base unit. Conversion defined per SKU in pack config.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ================================================================
  // SCR-UOM-04: UOM Detail View — FR-05.2, FR-02.2, FR-02.3
  // ================================================================
  if (screen === "detail" && detailUom) {
    const u = detailUom;
    const deps = getDeps(u.code);
    const totalDeps = deps.skus + deps.packConfigs + deps.inventory + deps.orders;
    return (
      <div style={{ fontFamily: "Arial", maxWidth: 800, margin: "0 auto", padding: 20 }}>
        {/* Error Banner */}
        {error && (
          <div style={{ background: "#FFEBEE", color: "#C62828", padding: 12, marginBottom: 16, borderRadius: 4, border: "1px solid #FFCDD2" }}>
            <strong>Error:</strong> {error}
            <button onClick={() => setError(null)} style={{ float: "right", background: "none", border: "none", cursor: "pointer" }}>✕</button>
          </div>
        )}

        {/* Loading Overlay */}
        {loading && (
          <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
            <div style={{ background: "white", padding: 20, borderRadius: 8 }}>Loading...</div>
          </div>
        )}

        <div style={{ background: "#1F4E79", color: "white", padding: "16px 24px", borderRadius: "8px 8px 0 0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 20, fontWeight: "bold" }}>{u.code} — {u.name}</div>
            <div style={{ fontSize: 12, opacity: 0.8 }}>SCR-UOM-04 | FR-05.2 | UOM Detail View</div>
          </div>
          <button onClick={() => { setScreen("list"); setDetailUom(null); }} style={{ background: "rgba(255,255,255,0.2)", color: "white", border: "1px solid rgba(255,255,255,0.4)", padding: "6px 16px", borderRadius: 4, cursor: "pointer" }}>Back to List</button>
        </div>
        <div style={{ background: "white", border: "1px solid #ddd", borderTop: "none", padding: 24 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
            {/* FR-02.2: Read-only fields for locked classes */}
            <div>
              <div style={{ fontSize: 11, color: "#999", marginBottom: 2 }}>UOM Code</div>
              <div style={{ fontSize: 16, fontWeight: "bold", fontFamily: "monospace" }}>{u.code}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: "#999", marginBottom: 2 }}>Name</div>
              <div style={{ fontSize: 16 }}>{u.name}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: "#999", marginBottom: 2 }}>Class</div>
              <div><span style={{ background: classColors[u.class], padding: "4px 12px", borderRadius: 4 }}>{u.class} {isLocked(u.class) ? "🔒 Locked" : "📦 Extensible"}</span></div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: "#999", marginBottom: 2 }}>Status</div>
              <div><span style={{ background: statusColors[u.status].bg, color: statusColors[u.status].fg, padding: "4px 12px", borderRadius: 12, fontWeight: "bold" }}>{u.status}</span></div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: "#999", marginBottom: 2 }}>Global Factor {isLocked(u.class) && <span style={{ color: "#E65100" }}>(read-only)</span>}</div>
              <div style={{ fontSize: 16, fontFamily: "monospace" }}>{u.factor}</div>
            </div>
            {/* FR-02.3: Precision editable in DRAFT */}
            <div>
              <div style={{ fontSize: 11, color: "#999", marginBottom: 2 }}>Decimal Precision {u.status === "DRAFT" && "(editable)"}</div>
              {u.status === "DRAFT" ? (
                <select value={u.precision} onChange={e => { setDetailUom({...u, precision: parseInt(e.target.value)}); setUoms(prev => prev.map(x => x.code === u.code ? {...x, precision: parseInt(e.target.value)} : x)); }} style={{ padding: 6, fontSize: 14, width: 80 }}>
                  {[0,1,2,3,4,5,6].map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              ) : <div style={{ fontSize: 16 }}>{u.precision}</div>}
            </div>
            {/* FR-02.4: Base standard conditional */}
            {u.class !== "PACKAGING" && (
              <div>
                <div style={{ fontSize: 11, color: "#999", marginBottom: 2 }}>Base Standard</div>
                <div>{u.base ? <span style={{ color: "#2E7D32", fontWeight: "bold" }}>⭐ YES — Base unit for {u.class}</span> : hasBase(u.class) ? <span style={{ color: "#999" }}>No (base is {getBase(u.class)?.code})</span> : <span style={{ color: "#E65100" }}>No base set for {u.class}</span>}</div>
              </div>
            )}
          </div>

          {/* Downstream references panel */}
          <div style={{ background: "#F5F5F5", borderRadius: 4, padding: 16, marginBottom: 16 }}>
            <div style={{ fontWeight: "bold", marginBottom: 8, fontSize: 13 }}>Downstream References (FR-04.1)</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 8 }}>
              <div style={{ background: "white", borderRadius: 4, padding: 8, textAlign: "center" }}><div style={{ fontSize: 20, fontWeight: "bold" }}>{deps.skus}</div><div style={{ fontSize: 10, color: "#666" }}>SKUs (base_uom)</div></div>
              <div style={{ background: "white", borderRadius: 4, padding: 8, textAlign: "center" }}><div style={{ fontSize: 20, fontWeight: "bold" }}>{deps.packConfigs}</div><div style={{ fontSize: 10, color: "#666" }}>Pack Configs</div></div>
              <div style={{ background: "white", borderRadius: 4, padding: 8, textAlign: "center" }}><div style={{ fontSize: 20, fontWeight: "bold" }}>{deps.inventory}</div><div style={{ fontSize: 10, color: "#666" }}>Inventory Records</div></div>
              <div style={{ background: "white", borderRadius: 4, padding: 8, textAlign: "center" }}><div style={{ fontSize: 20, fontWeight: "bold" }}>{deps.orders}</div><div style={{ fontSize: 10, color: "#666" }}>Open Orders</div></div>
            </div>
          </div>

          {/* Action buttons */}
          <div style={{ display: "flex", gap: 8 }}>
            {u.status === "DRAFT" && <button onClick={() => { activate(u.code); setDetailUom({...u, status: "ACTIVE"}); }} style={{ background: "#1976D2", color: "white", border: "none", padding: "10px 20px", borderRadius: 4, cursor: "pointer", fontWeight: "bold" }}>Activate</button>}
            {u.status === "ACTIVE" && <button onClick={() => totalDeps > 0 ? setShowDeactivate(u) : (deactivate(u.code), setDetailUom({...u, status: "INACTIVE"}))} style={{ background: "#E53935", color: "white", border: "none", padding: "10px 20px", borderRadius: 4, cursor: "pointer" }}>Deactivate</button>}
            {u.status === "INACTIVE" && <button onClick={() => { reactivate(u.code); setDetailUom({...u, status: "ACTIVE"}); }} style={{ background: "#F57F17", color: "white", border: "none", padding: "10px 20px", borderRadius: 4, cursor: "pointer" }}>Reactivate</button>}
          </div>
        </div>
      </div>
    );
  }

  // ================================================================
  // SCR-UOM-01: UOM List & Grid (main screen)
  // FR-02.1, FR-02.2, FR-02.3, FR-02.4, FR-02.6, FR-05.1
  // ================================================================
  return (
    <div style={{ fontFamily: "Arial", maxWidth: 1200, margin: "0 auto", padding: 20 }}>
      {/* Error Banner */}
      {error && (
        <div style={{ background: "#FFEBEE", color: "#C62828", padding: 12, marginBottom: 16, borderRadius: 4, border: "1px solid #FFCDD2" }}>
          <strong>Error:</strong> {error}
          <button onClick={() => setError(null)} style={{ float: "right", background: "none", border: "none", cursor: "pointer" }}>✕</button>
        </div>
      )}

      {/* Loading Overlay */}
      {loading && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "white", padding: 20, borderRadius: 8 }}>Loading...</div>
        </div>
      )}

      {/* Header */}
      <div style={{ background: "#1F4E79", color: "white", padding: "16px 24px", borderRadius: "8px 8px 0 0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 20, fontWeight: "bold" }}>Unit of Measure Master</div>
          <div style={{ fontSize: 12, opacity: 0.8 }}>UOMMST01 | SCR-UOM-01 | {uoms.filter(u => u.status === "ACTIVE").length} active / {uoms.filter(u => u.status === "DRAFT").length} draft / {uoms.length} total</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {/* FR-05.5: Base standards summary link */}
          <button onClick={() => setScreen("baseStandards")} style={{ background: "rgba(255,255,255,0.2)", color: "white", border: "1px solid rgba(255,255,255,0.4)", padding: "8px 14px", borderRadius: 4, cursor: "pointer", fontSize: 12 }}>⭐ Base Standards</button>
          {/* FR-03.2: Create PACKAGING UOM */}
          <button onClick={() => setShowCreate(true)} style={{ background: "#2E7D32", color: "white", border: "none", padding: "8px 16px", borderRadius: 4, cursor: "pointer", fontWeight: "bold" }}>+ Create PACKAGING UOM</button>
        </div>
      </div>

      {/* FR-05.1: Class filter tabs */}
      <div style={{ display: "flex", gap: 2, background: "#f5f5f5", padding: "8px 8px 0" }}>
        {allClasses.map(c => {
          const count = c === "ALL" ? uoms.length : uoms.filter(u => u.class === c).length;
          return (
            <button key={c} onClick={() => setClassTab(c)} style={{ padding: "8px 16px", border: "none", borderRadius: "6px 6px 0 0", background: classTab === c ? "white" : "transparent", fontWeight: classTab === c ? "bold" : "normal", cursor: "pointer", color: classTab === c ? "#1F4E79" : "#666", borderBottom: classTab === c ? "2px solid #1F4E79" : "none" }}>
              {c} <span style={{ fontSize: 11, color: "#999" }}>({count})</span>
              {c !== "ALL" && isLocked(c) && <span style={{ fontSize: 9, marginLeft: 4, color: "#E65100" }}>🔒</span>}
              {c !== "ALL" && !isLocked(c) && <span style={{ fontSize: 9, marginLeft: 4, color: "#2E7D32" }}>📦</span>}
            </button>
          );
        })}
      </div>

      {/* FR-05.1: Status filter + Search + Bulk actions */}
      <div style={{ background: "white", borderLeft: "1px solid #ddd", borderRight: "1px solid #ddd", padding: "12px 16px", display: "flex", gap: 12, alignItems: "center" }}>
        <div style={{ display: "flex", gap: 4 }}>
          {statusOptions.map(s => (
            <button key={s} onClick={() => setStatusFilter(s)} style={{ padding: "4px 12px", border: "1px solid #ddd", borderRadius: 16, background: statusFilter === s ? "#1F4E79" : "white", color: statusFilter === s ? "white" : "#666", cursor: "pointer", fontSize: 11, fontWeight: statusFilter === s ? "bold" : "normal" }}>
              {s} {s !== "ALL" && <span>({uoms.filter(u => (classTab === "ALL" || u.class === classTab) && u.status === s).length})</span>}
            </button>
          ))}
        </div>
        <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search by code or name..." style={{ flex: 1, padding: "6px 12px", border: "1px solid #ddd", borderRadius: 4, fontSize: 13 }} />
        {/* FR-02.6: Bulk activation */}
        {selectedCodes.length > 0 && (
          <button onClick={bulkActivate} style={{ background: "#1976D2", color: "white", border: "none", padding: "6px 16px", borderRadius: 4, cursor: "pointer", fontSize: 12, fontWeight: "bold" }}>
            Activate Selected ({selectedCodes.length})
          </button>
        )}
      </div>

      {/* Base standard indicator per class tab */}
      {classTab !== "ALL" && classTab !== "PACKAGING" && (
        <div style={{ background: hasBase(classTab) ? "#E8F5E9" : "#FFF3E0", borderLeft: "1px solid #ddd", borderRight: "1px solid #ddd", padding: "8px 16px", fontSize: 12, display: "flex", alignItems: "center", gap: 8 }}>
          {hasBase(classTab) ? (
            <><span style={{ fontWeight: "bold", color: "#2E7D32" }}>⭐ Base: {getBase(classTab).code} ({getBase(classTab).name})</span> — all conversions relative to this unit</>
          ) : (
            <><span style={{ fontWeight: "bold", color: "#E65100" }}>⚠ No base unit activated for {classTab}</span> — activate a unit with base flag to enable cross-SKU reporting</>
          )}
        </div>
      )}

      {/* FR-02.1: Main UOM grid */}
      <table style={{ width: "100%", borderCollapse: "collapse", background: "white", border: "1px solid #ddd" }}>
        <thead>
          <tr style={{ background: "#E8EEF4" }}>
            {/* FR-02.6: Bulk select checkbox */}
            <th style={{ padding: 10, width: 36, borderBottom: "2px solid #1F4E79" }}>
              <input type="checkbox" onChange={selectAllFiltered} checked={selectedCodes.length > 0 && selectedCodes.length === filtered.filter(u => u.status === "DRAFT").length} />
            </th>
            <th style={{ padding: 10, textAlign: "left", fontSize: 12, borderBottom: "2px solid #1F4E79" }}>Code</th>
            <th style={{ padding: 10, textAlign: "left", fontSize: 12, borderBottom: "2px solid #1F4E79" }}>Name</th>
            <th style={{ padding: 10, textAlign: "left", fontSize: 12, borderBottom: "2px solid #1F4E79" }}>Class</th>
            {/* FR-02.2: Factor — read-only for locked */}
            <th style={{ padding: 10, textAlign: "right", fontSize: 12, borderBottom: "2px solid #1F4E79" }}>Factor</th>
            {/* FR-02.3: Precision — editable */}
            <th style={{ padding: 10, textAlign: "center", fontSize: 12, borderBottom: "2px solid #1F4E79" }}>Precision</th>
            {/* FR-02.4: Base — conditional */}
            <th style={{ padding: 10, textAlign: "center", fontSize: 12, borderBottom: "2px solid #1F4E79" }}>Base</th>
            <th style={{ padding: 10, textAlign: "center", fontSize: 12, borderBottom: "2px solid #1F4E79" }}>Status</th>
            <th style={{ padding: 10, textAlign: "center", fontSize: 12, borderBottom: "2px solid #1F4E79" }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((u, i) => (
            <tr key={u.code} style={{ background: i % 2 === 0 ? "white" : "#FAFAFA", borderBottom: "1px solid #eee", cursor: "pointer" }} onDoubleClick={() => { setDetailUom(u); setScreen("detail"); }}>
              <td style={{ padding: 10, textAlign: "center" }}>
                {u.status === "DRAFT" && <input type="checkbox" checked={selectedCodes.includes(u.code)} onChange={() => toggleSelect(u.code)} />}
              </td>
              <td style={{ padding: 10, fontWeight: "bold", fontFamily: "monospace" }}>{u.code}</td>
              <td style={{ padding: 10 }}>{u.name}</td>
              <td style={{ padding: 10 }}>
                <span style={{ background: classColors[u.class], padding: "2px 8px", borderRadius: 4, fontSize: 12 }}>
                  {u.class}{isLocked(u.class) ? " 🔒" : " 📦"}
                </span>
              </td>
              <td style={{ padding: 10, textAlign: "right", fontFamily: "monospace", color: isLocked(u.class) ? "#999" : "#333" }}>{u.factor}</td>
              <td style={{ padding: 10, textAlign: "center" }}>
                {u.status === "DRAFT" ? (
                  <select value={u.precision} onChange={e => setUoms(prev => prev.map(x => x.code === u.code ? {...x, precision: parseInt(e.target.value)} : x))} style={{ width: 50, textAlign: "center", padding: 2 }}>
                    {[0,1,2,3,4,5,6].map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                ) : <span>{u.precision}</span>}
              </td>
              <td style={{ padding: 10, textAlign: "center" }}>
                {u.class !== "PACKAGING" ? (
                  u.base && u.status === "ACTIVE" ? <span style={{ color: "#2E7D32" }}>⭐</span> :
                  u.status === "DRAFT" && !hasBase(u.class) ? <input type="checkbox" checked={u.base} onChange={() => toggleBase(u.code, u.class)} /> :
                  u.status === "DRAFT" && hasBase(u.class) ? <input type="checkbox" checked={false} disabled title={`Base already set: ${getBase(u.class)?.code}`} /> :
                  <span style={{ color: "#ccc" }}>—</span>
                ) : <span style={{ color: "#ccc" }}>—</span>}
              </td>
              <td style={{ padding: 10, textAlign: "center" }}>
                <span style={{ padding: "2px 10px", borderRadius: 12, fontSize: 11, fontWeight: "bold", background: statusColors[u.status].bg, color: statusColors[u.status].fg }}>{u.status}</span>
              </td>
              <td style={{ padding: 10, textAlign: "center" }}>
                {u.status === "DRAFT" && <button onClick={(e) => { e.stopPropagation(); activate(u.code); }} style={{ background: "#1976D2", color: "white", border: "none", padding: "4px 12px", borderRadius: 4, cursor: "pointer", fontSize: 11 }}>Activate</button>}
                {u.status === "ACTIVE" && <button onClick={(e) => { e.stopPropagation(); hasDeps(u.code) ? setShowDeactivate(u) : deactivate(u.code); }} style={{ background: "#E53935", color: "white", border: "none", padding: "4px 12px", borderRadius: 4, cursor: "pointer", fontSize: 11 }}>Deactivate</button>}
                {u.status === "INACTIVE" && <button onClick={(e) => { e.stopPropagation(); reactivate(u.code); }} style={{ background: "#F57F17", color: "white", border: "none", padding: "4px 12px", borderRadius: 4, cursor: "pointer", fontSize: 11 }}>Reactivate</button>}
              </td>
            </tr>
          ))}
          {filtered.length === 0 && (
            <tr><td colSpan={9} style={{ padding: 40, textAlign: "center", color: "#999" }}>No UOMs match the current filters</td></tr>
          )}
        </tbody>
      </table>

      {/* FR info banner */}
      <div style={{ background: "#E3F2FD", border: "1px solid #90CAF9", borderRadius: "0 0 4px 4px", padding: 12, fontSize: 11, lineHeight: 1.6 }}>
        <strong>🔒 Locked Classes</strong> (COUNT, WEIGHT, VOLUME, LENGTH): Activate/deactivate only. New units require code deployment (DD-UOM-06).
        <strong style={{ marginLeft: 12 }}>📦 PACKAGING</strong>: Admin can create new UOMs. Factor = NULL (SKU-specific in pack config).
        <strong style={{ marginLeft: 12 }}>⭐ Base</strong>: One per class. First-come lock. Used for cross-SKU reporting.
        <br /><span style={{ color: "#666" }}>Double-click any row for detail view (SCR-UOM-04). | Tip: Filter by DRAFT status to see what needs activation.</span>
      </div>

      {/* ============================================================
          SCR-UOM-03: Create PACKAGING Modal — FR-03.2, FR-03.3
          ============================================================ */}
      {showCreate && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "white", padding: 32, borderRadius: 8, width: 440 }}>
            <h3 style={{ margin: "0 0 4px", color: "#1F4E79" }}>Create PACKAGING UOM</h3>
            <div style={{ fontSize: 11, color: "#999", marginBottom: 16 }}>SCR-UOM-03 | FR-03.2 | Only PACKAGING class allows admin creation</div>
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: "bold" }}>UOM Code <span style={{ color: "#E53935" }}>*</span></label>
              <input value={newCode} onChange={e => setNewCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="e.g., CRATE" maxLength={10} style={{ width: "100%", padding: 8, border: "1px solid #ccc", borderRadius: 4, fontFamily: "monospace" }} />
              <div style={{ fontSize: 10, color: "#999", marginTop: 2 }}>Uppercase, 2-10 chars, alphanumeric (VR-UOM-001)</div>
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: "bold" }}>Name <span style={{ color: "#E53935" }}>*</span></label>
              <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="e.g., Crate" style={{ width: "100%", padding: 8, border: "1px solid #ccc", borderRadius: 4 }} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 16 }}>
              <div>
                <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: "bold" }}>Class</label>
                <input value="PACKAGING" disabled style={{ width: "100%", padding: 8, border: "1px solid #ccc", borderRadius: 4, background: "#f5f5f5", fontSize: 12 }} />
              </div>
              <div>
                <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: "bold" }}>Factor</label>
                <input value="NULL" disabled style={{ width: "100%", padding: 8, border: "1px solid #ccc", borderRadius: 4, background: "#f5f5f5", fontSize: 12 }} />
              </div>
              {/* FR-03.2: Precision field (was missing in v1.1) */}
              <div>
                <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: "bold" }}>Precision</label>
                <select value={newPrecision} onChange={e => setNewPrecision(parseInt(e.target.value))} style={{ width: "100%", padding: 8, border: "1px solid #ccc", borderRadius: 4 }}>
                  {[0,1,2,3,4,5,6].map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
            {/* FR-03.3: Locked class block notice */}
            <div style={{ background: "#FFF3E0", border: "1px solid #FFB74D", borderRadius: 4, padding: 8, marginBottom: 16, fontSize: 11 }}>
              Only PACKAGING class allows creation. COUNT, WEIGHT, VOLUME, LENGTH are system-managed (BR-UOM-011). Attempting to create in a locked class returns ERR-UOM-001.
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={createPkg} disabled={!newCode || !newName || newCode.length < 2} style={{ flex: 1, background: newCode && newName && newCode.length >= 2 ? "#2E7D32" : "#ccc", color: "white", border: "none", padding: "10px", borderRadius: 4, cursor: newCode && newName ? "pointer" : "not-allowed", fontWeight: "bold" }}>Create as DRAFT</button>
              <button onClick={() => { setShowCreate(false); setNewCode(""); setNewName(""); setNewPrecision(0); }} style={{ flex: 1, background: "#f5f5f5", border: "1px solid #ccc", padding: "10px", borderRadius: 4, cursor: "pointer" }}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          SCR-UOM-05: Deactivation Confirmation — FR-04.1, FR-04.2
          ============================================================ */}
      {showDeactivate && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "white", padding: 32, borderRadius: 8, width: 500 }}>
            <h3 style={{ margin: "0 0 4px", color: "#C62828" }}>Cannot Deactivate — Active References</h3>
            <div style={{ fontSize: 11, color: "#999", marginBottom: 16 }}>SCR-UOM-05 | FR-04.1 | BR-UOM-007: Cannot deactivate UOM with active downstream references</div>
            <div style={{ background: "#FFEBEE", borderRadius: 4, padding: 16, marginBottom: 16 }}>
              <div style={{ fontWeight: "bold", marginBottom: 8 }}>{showDeactivate.code} ({showDeactivate.name}) has active references:</div>
              {(() => {
                const d = getDeps(showDeactivate.code);
                return (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    {d.skus > 0 && <div style={{ background: "white", padding: 8, borderRadius: 4 }}>SKUs using as base_uom: <strong>{d.skus}</strong></div>}
                    {d.packConfigs > 0 && <div style={{ background: "white", padding: 8, borderRadius: 4 }}>Pack configurations: <strong>{d.packConfigs}</strong></div>}
                    {d.inventory > 0 && <div style={{ background: "white", padding: 8, borderRadius: 4 }}>Active inventory records: <strong>{d.inventory}</strong></div>}
                    {d.orders > 0 && <div style={{ background: "white", padding: 8, borderRadius: 4 }}>Open order lines: <strong>{d.orders}</strong></div>}
                  </div>
                );
              })()}
            </div>
            <div style={{ fontSize: 12, color: "#666", marginBottom: 16 }}>
              To deactivate this UOM, first reassign or remove all downstream references. ERR-UOM-004 will be returned if deactivation is attempted via API.
            </div>
            <button onClick={() => setShowDeactivate(null)} style={{ width: "100%", background: "#f5f5f5", border: "1px solid #ccc", padding: "10px", borderRadius: 4, cursor: "pointer" }}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
