import React, { useState, useEffect } from 'react';
import { User, Activity, Plus, Trash2, Search, Heart, Thermometer, Scale, TrendingUp } from 'lucide-react';

const FHIRHealthSystem = () => {
  const [patients, setPatients] = useState([]);
  const [observations, setObservations] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [activeTab, setActiveTab] = useState('patients');
  const [searchTerm, setSearchTerm] = useState('');

  // Form states
  const [patientForm, setPatientForm] = useState({
    id: '',
    name: '',
    gender: 'male',
    birthDate: '',
    phone: '',
    address: ''
  });

  const [observationForm, setObservationForm] = useState({
    type: 'blood-pressure',
    value: '',
    unit: 'mmHg',
    date: new Date().toISOString().split('T')[0]
  });

  // Load data from storage on mount
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const patientsData = await window.storage.get('fhir-patients');
      const observationsData = await window.storage.get('fhir-observations');
      
      if (patientsData) setPatients(JSON.parse(patientsData.value));
      if (observationsData) setObservations(JSON.parse(observationsData.value));
    } catch (error) {
      console.log('No existing data found, starting fresh');
    }
  };

  const savePatients = async (newPatients) => {
    setPatients(newPatients);
    await window.storage.set('fhir-patients', JSON.stringify(newPatients));
  };

  const saveObservations = async (newObservations) => {
    setObservations(newObservations);
    await window.storage.set('fhir-observations', JSON.stringify(newObservations));
  };

  // FHIR Patient Resource
  const createFHIRPatient = (formData) => {
    return {
      resourceType: "Patient",
      id: formData.id || `patient-${Date.now()}`,
      active: true,
      name: [{
        use: "official",
        text: formData.name,
        family: formData.name.split(' ').pop(),
        given: formData.name.split(' ').slice(0, -1)
      }],
      gender: formData.gender,
      birthDate: formData.birthDate,
      telecom: [{
        system: "phone",
        value: formData.phone,
        use: "mobile"
      }],
      address: [{
        use: "home",
        text: formData.address,
        city: formData.address.split(',')[0]?.trim() || ''
      }],
      meta: {
        lastUpdated: new Date().toISOString()
      }
    };
  };

  // FHIR Observation Resource
  const createFHIRObservation = (patientId, formData) => {
    const observationTypes = {
      'blood-pressure': {
        code: '85354-9',
        display: 'Blood Pressure',
        system: 'http://loinc.org'
      },
      'heart-rate': {
        code: '8867-4',
        display: 'Heart Rate',
        system: 'http://loinc.org'
      },
      'temperature': {
        code: '8310-5',
        display: 'Body Temperature',
        system: 'http://loinc.org'
      },
      'weight': {
        code: '29463-7',
        display: 'Body Weight',
        system: 'http://loinc.org'
      }
    };

    const obsType = observationTypes[formData.type];

    return {
      resourceType: "Observation",
      id: `obs-${Date.now()}`,
      status: "final",
      category: [{
        coding: [{
          system: "http://terminology.hl7.org/CodeSystem/observation-category",
          code: "vital-signs",
          display: "Vital Signs"
        }]
      }],
      code: {
        coding: [{
          system: obsType.system,
          code: obsType.code,
          display: obsType.display
        }],
        text: obsType.display
      },
      subject: {
        reference: `Patient/${patientId}`,
        display: patients.find(p => p.id === patientId)?.name[0].text
      },
      effectiveDateTime: formData.date,
      valueQuantity: {
        value: parseFloat(formData.value),
        unit: formData.unit,
        system: "http://unitsofmeasure.org",
        code: formData.unit
      },
      meta: {
        lastUpdated: new Date().toISOString()
      }
    };
  };

  const handleAddPatient = async () => {
    if (!patientForm.name || !patientForm.birthDate || !patientForm.phone || !patientForm.address) {
      alert('Mohon lengkapi semua field');
      return;
    }
    const fhirPatient = createFHIRPatient(patientForm);
    await savePatients([...patients, fhirPatient]);
    setPatientForm({
      id: '',
      name: '',
      gender: 'male',
      birthDate: '',
      phone: '',
      address: ''
    });
  };

  const handleDeletePatient = async (patientId) => {
    await savePatients(patients.filter(p => p.id !== patientId));
    await saveObservations(observations.filter(o => !o.subject.reference.includes(patientId)));
    if (selectedPatient?.id === patientId) setSelectedPatient(null);
  };

  const handleAddObservation = async () => {
    if (!selectedPatient || !observationForm.value) {
      alert('Mohon lengkapi semua field');
      return;
    }
    
    const fhirObservation = createFHIRObservation(selectedPatient.id, observationForm);
    await saveObservations([...observations, fhirObservation]);
    setObservationForm({
      type: 'blood-pressure',
      value: '',
      unit: 'mmHg',
      date: new Date().toISOString().split('T')[0]
    });
  };

  const handleDeleteObservation = async (obsId) => {
    await saveObservations(observations.filter(o => o.id !== obsId));
  };

  const getPatientObservations = (patientId) => {
    return observations.filter(o => o.subject.reference.includes(patientId));
  };

  const filteredPatients = patients.filter(p => 
    p.name[0].text.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getObservationIcon = (type) => {
    const icons = {
      'Blood Pressure': Heart,
      'Heart Rate': Activity,
      'Body Temperature': Thermometer,
      'Body Weight': Scale
    };
    const Icon = icons[type] || TrendingUp;
    return <Icon className="w-4 h-4" />;
  };

  const updateObservationUnit = (type) => {
    const units = {
      'blood-pressure': 'mmHg',
      'heart-rate': 'bpm',
      'temperature': '°C',
      'weight': 'kg'
    };
    setObservationForm({...observationForm, type, unit: units[type]});
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white">
            <h1 className="text-3xl font-bold mb-2">Sistem Manajemen Pasien FHIR</h1>
            <p className="text-blue-100">Fast Healthcare Interoperability Resources Implementation</p>
          </div>

          {/* Tabs */}
          <div className="border-b border-gray-200">
            <div className="flex">
              <button
                onClick={() => setActiveTab('patients')}
                className={`px-6 py-3 font-medium ${activeTab === 'patients' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500'}`}
              >
                <User className="w-5 h-5 inline mr-2" />
                Daftar Pasien
              </button>
              <button
                onClick={() => setActiveTab('observations')}
                className={`px-6 py-3 font-medium ${activeTab === 'observations' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500'}`}
              >
                <Activity className="w-5 h-5 inline mr-2" />
                Observasi Medis
              </button>
            </div>
          </div>

          <div className="p-6">
            {/* Patients Tab */}
            {activeTab === 'patients' && (
              <div className="grid md:grid-cols-2 gap-6">
                {/* Add Patient Form */}
                <div className="bg-gray-50 rounded-lg p-6">
                  <h2 className="text-xl font-bold mb-4 text-gray-800">Tambah Pasien Baru</h2>
                  <div className="space-y-4">
                    <input
                      type="text"
                      placeholder="Nama Lengkap"
                      value={patientForm.name}
                      onChange={(e) => setPatientForm({...patientForm, name: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    <select
                      value={patientForm.gender}
                      onChange={(e) => setPatientForm({...patientForm, gender: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="male">Laki-laki</option>
                      <option value="female">Perempuan</option>
                      <option value="other">Lainnya</option>
                    </select>
                    <input
                      type="date"
                      value={patientForm.birthDate}
                      onChange={(e) => setPatientForm({...patientForm, birthDate: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    <input
                      type="tel"
                      placeholder="Nomor Telepon"
                      value={patientForm.phone}
                      onChange={(e) => setPatientForm({...patientForm, phone: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    <input
                      type="text"
                      placeholder="Alamat"
                      value={patientForm.address}
                      onChange={(e) => setPatientForm({...patientForm, address: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    <button
                      onClick={handleAddPatient}
                      className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition flex items-center justify-center gap-2"
                    >
                      <Plus className="w-5 h-5" />
                      Tambah Pasien
                    </button>
                  </div>
                </div>

                {/* Patient List */}
                <div>
                  <div className="mb-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Cari pasien..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-3 max-h-[600px] overflow-y-auto">
                    {filteredPatients.length === 0 ? (
                      <p className="text-gray-500 text-center py-8">Belum ada data pasien</p>
                    ) : (
                      filteredPatients.map(patient => (
                        <div
                          key={patient.id}
                          className={`bg-white border-2 rounded-lg p-4 cursor-pointer transition ${
                            selectedPatient?.id === patient.id ? 'border-blue-500 shadow-md' : 'border-gray-200 hover:border-blue-300'
                          }`}
                          onClick={() => setSelectedPatient(patient)}
                        >
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <h3 className="font-bold text-lg text-gray-800">{patient.name[0].text}</h3>
                              <p className="text-sm text-gray-600">ID: {patient.id}</p>
                              <p className="text-sm text-gray-600">Gender: {patient.gender}</p>
                              <p className="text-sm text-gray-600">Lahir: {patient.birthDate}</p>
                              <p className="text-sm text-gray-600">Telp: {patient.telecom[0].value}</p>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeletePatient(patient.id);
                              }}
                              className="text-red-500 hover:text-red-700"
                            >
                              <Trash2 className="w-5 h-5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Observations Tab */}
            {activeTab === 'observations' && (
              <div className="grid md:grid-cols-2 gap-6">
                {/* Add Observation Form */}
                <div className="bg-gray-50 rounded-lg p-6">
                  <h2 className="text-xl font-bold mb-4 text-gray-800">Tambah Observasi Medis</h2>
                  {!selectedPatient ? (
                    <p className="text-gray-600">Pilih pasien terlebih dahulu dari tab Daftar Pasien</p>
                  ) : (
                    <div className="space-y-4">
                      <div className="bg-blue-50 p-3 rounded-lg">
                        <p className="text-sm text-gray-600">Pasien yang dipilih:</p>
                        <p className="font-bold text-gray-800">{selectedPatient.name[0].text}</p>
                      </div>
                      <select
                        value={observationForm.type}
                        onChange={(e) => updateObservationUnit(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="blood-pressure">Tekanan Darah</option>
                        <option value="heart-rate">Detak Jantung</option>
                        <option value="temperature">Suhu Tubuh</option>
                        <option value="weight">Berat Badan</option>
                      </select>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          step="0.1"
                          placeholder="Nilai"
                          value={observationForm.value}
                          onChange={(e) => setObservationForm({...observationForm, value: e.target.value})}
                          className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        <input
                          type="text"
                          value={observationForm.unit}
                          readOnly
                          className="w-24 px-4 py-2 border border-gray-300 rounded-lg bg-gray-100"
                        />
                      </div>
                      <input
                        type="date"
                        value={observationForm.date}
                        onChange={(e) => setObservationForm({...observationForm, date: e.target.value})}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      <button
                        onClick={handleAddObservation}
                        className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition flex items-center justify-center gap-2"
                      >
                        <Plus className="w-5 h-5" />
                        Tambah Observasi
                      </button>
                    </div>
                  )}
                </div>

                {/* Observations List */}
                <div>
                  <h2 className="text-xl font-bold mb-4 text-gray-800">
                    {selectedPatient ? `Riwayat Observasi - ${selectedPatient.name[0].text}` : 'Semua Observasi'}
                  </h2>
                  <div className="space-y-3 max-h-[600px] overflow-y-auto">
                    {(selectedPatient ? getPatientObservations(selectedPatient.id) : observations).length === 0 ? (
                      <p className="text-gray-500 text-center py-8">Belum ada data observasi</p>
                    ) : (
                      (selectedPatient ? getPatientObservations(selectedPatient.id) : observations).map(obs => (
                        <div key={obs.id} className="bg-white border border-gray-200 rounded-lg p-4">
                          <div className="flex justify-between items-start">
                            <div className="flex gap-3 flex-1">
                              <div className="bg-blue-100 p-2 rounded-lg">
                                {getObservationIcon(obs.code.text)}
                              </div>
                              <div>
                                <h3 className="font-bold text-gray-800">{obs.code.text}</h3>
                                <p className="text-2xl font-bold text-blue-600">
                                  {obs.valueQuantity.value} {obs.valueQuantity.unit}
                                </p>
                                <p className="text-sm text-gray-600">Tanggal: {obs.effectiveDateTime}</p>
                                <p className="text-xs text-gray-500">Pasien: {obs.subject.display}</p>
                              </div>
                            </div>
                            <button
                              onClick={() => handleDeleteObservation(obs.id)}
                              className="text-red-500 hover:text-red-700"
                            >
                              <Trash2 className="w-5 h-5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Info */}
        <div className="mt-6 bg-white rounded-lg p-4 shadow">
          <h3 className="font-bold text-gray-800 mb-2">Informasi FHIR Resources:</h3>
          <ul className="text-sm text-gray-600 space-y-1">
            <li>✓ <strong>Patient Resource</strong>: Menyimpan data demografis pasien sesuai standar FHIR R4</li>
            <li>✓ <strong>Observation Resource</strong>: Menyimpan data vital signs dengan coding LOINC</li>
            <li>✓ <strong>Interoperability</strong>: Menggunakan struktur data yang kompatibel dengan sistem FHIR lainnya</li>
            <li>✓ <strong>Persistent Storage</strong>: Data tersimpan dan dapat diakses kembali</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default FHIRHealthSystem;