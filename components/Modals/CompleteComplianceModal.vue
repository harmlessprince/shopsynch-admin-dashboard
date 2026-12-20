<template>
  <vue-final-modal
    v-slot="{ close }"
    modal-id="completeComplianceModal"
    :lock-scroll="false"
    @click-outside="handleClose(close)"
  >
    <div class="w-[calc(100vw-3.2rem)] sm:w-[780px] max-h-[92vh] overflow-y-auto absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[99999999]">
      <div class="bg-white rounded-[12px] shadow-xl overflow-hidden border border-[#E0E0E0]">
        <!-- Header -->
        <div class="flex items-center justify-between px-[2.4rem] pt-[2.4rem] pb-[1.6rem] border-b border-[#E0E0E0] bg-[#FAFAFA]">
          <div class="flex items-center gap-[1.2rem]">
            <div class="w-[4rem] h-[4rem] rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <span class="material-symbols-outlined text-[2.2rem]">policy</span>
            </div>
            <div>
              <h2 class="font-[700] text-[1.8rem] text-[#1B1B19]">Complete Compliance on Behalf of Merchant</h2>
              <p class="text-[1.3rem] text-[#616161]">
                {{ merchant?.businessTradingName || merchant?.name || "Merchant" }}
                <span v-if="merchant?.code" class="text-primary font-[500]">· {{ merchant.code }}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            class="p-[0.4rem] rounded-[6px] hover:bg-[#EBEBEB] transition-colors cursor-pointer text-[#616161]"
            @click="handleClose(close)"
          >
            <span class="material-symbols-outlined text-[2.4rem]">close</span>
          </button>
        </div>

        <!-- Navigation Tabs -->
        <div class="flex border-b border-[#E0E0E0] bg-white px-[2.4rem]">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            :class="[
              'flex items-center gap-[0.8rem] py-[1.4rem] px-[1.2rem] text-[1.4rem] font-[600] border-b-2 transition-colors cursor-pointer',
              activeTab === tab.id
                ? 'border-primary text-primary'
                : stepErrorCount(tab.id) > 0
                  ? 'border-rose-400 text-rose-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
            ]"
            @click="selectTab(tab.id)"
          >
            <span class="material-symbols-outlined text-[1.8rem]">{{ tab.icon }}</span>
            <span>{{ tab.label }}</span>
            <span
              v-if="stepErrorCount(tab.id) > 0"
              class="ml-[0.2rem] inline-flex h-[1.8rem] min-w-[1.8rem] items-center justify-center rounded-full bg-rose-600 px-[0.5rem] text-[1.1rem] font-[700] text-white"
            >
              {{ stepErrorCount(tab.id) }}
            </span>
          </button>
        </div>

        <!-- Form Body -->
        <form novalidate class="p-[2.4rem] flex flex-col gap-y-[2rem]" @submit.prevent="handleSubmit(close)">
          <div
            v-if="currentStepErrorCount > 0"
            role="alert"
            class="rounded-[8px] border border-rose-300 bg-rose-50 px-[1.4rem] py-[1rem] text-[1.3rem] text-rose-800 flex items-start gap-[0.8rem]"
          >
            <span class="material-symbols-outlined text-[1.8rem] text-rose-600 shrink-0 mt-[0.1rem]">error</span>
            <span>Please fix the {{ currentStepErrorCount }} {{ currentStepErrorCount === 1 ? 'error' : 'errors' }} highlighted below before continuing.</span>
          </div>

          <!-- TAB 1: Business Profile -->
          <div v-show="activeTab === 'profile'" class="space-y-[1.6rem]">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-[1.6rem]">
              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">
                  Business Trading Name <span class="text-red-500">*</span>
                </label>
                <input
                  v-model="form.businessProfile.businessTradingName"
                  type="text"
                  placeholder="e.g. Acme Stores"
                  :class="inputClass(stepErrors.profile.businessTradingName)"
                >
                <p v-if="stepErrors.profile.businessTradingName" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.profile.businessTradingName }}
                </p>
              </div>

              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">
                  Business Type <span class="text-red-500">*</span>
                </label>
                <select
                  v-model="form.businessProfile.businessType"
                  :class="[inputClass(stepErrors.profile.businessType), 'bg-white']"
                >
                  <option value="starter">Starter Business (Unregistered)</option>
                  <option value="registered">Registered Business (CAC)</option>
                </select>
                <p v-if="stepErrors.profile.businessType" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.profile.businessType }}
                </p>
              </div>

              <div v-if="form.businessProfile.businessType === 'registered'" class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">
                  Registration Number (RC/BN) <span class="text-red-500">*</span>
                </label>
                <input
                  v-model="form.businessProfile.businessRegistrationNumber"
                  type="text"
                  placeholder="e.g. RC-1234567"
                  :class="inputClass(stepErrors.profile.businessRegistrationNumber)"
                >
                <p v-if="stepErrors.profile.businessRegistrationNumber" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.profile.businessRegistrationNumber }}
                </p>
              </div>

              <div v-if="form.businessProfile.businessType === 'registered'" class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">
                  Tax Identification Number (TIN) <span class="text-red-500">*</span>
                </label>
                <input
                  v-model="form.businessProfile.businessTaxIdNumber"
                  type="text"
                  placeholder="e.g. TIN-98765432"
                  :class="inputClass(stepErrors.profile.businessTaxIdNumber)"
                >
                <p v-if="stepErrors.profile.businessTaxIdNumber" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.profile.businessTaxIdNumber }}
                </p>
              </div>

              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">Industry Sector</label>
                <input
                  v-model="form.businessProfile.industry"
                  type="text"
                  placeholder="e.g. Retail, Fashion, Electronics"
                  :class="inputClass(stepErrors.profile.industry)"
                >
                <p v-if="stepErrors.profile.industry" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.profile.industry }}
                </p>
              </div>

              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">Expected Monthly Income</label>
                <input
                  v-model="form.businessProfile.businessExpectedMonthlyIncome"
                  type="text"
                  placeholder="e.g. 500000"
                  :class="inputClass(stepErrors.profile.businessExpectedMonthlyIncome)"
                >
                <p v-if="stepErrors.profile.businessExpectedMonthlyIncome" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.profile.businessExpectedMonthlyIncome }}
                </p>
              </div>

              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">Staff Size</label>
                <select
                  v-model="form.businessProfile.staffSize"
                  :class="[inputClass(stepErrors.profile.staffSize), 'bg-white']"
                >
                  <option value="">Select staff size</option>
                  <option value="1-5">1-5</option>
                  <option value="6-20">6-20</option>
                  <option value="21-50">21-50</option>
                  <option value="50+">50+</option>
                </select>
              </div>

              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">Website</label>
                <input
                  v-model="form.businessProfile.website"
                  type="text"
                  placeholder="https://..."
                  :class="inputClass(stepErrors.profile.website)"
                >
                <p v-if="stepErrors.profile.website" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.profile.website }}
                </p>
              </div>
            </div>

            <div class="flex flex-col gap-y-[0.6rem]">
              <label class="font-[600] text-[1.3rem] text-[#0F172A]">Business Description (min 10 characters)</label>
              <textarea
                v-model="form.businessProfile.businessDescription"
                rows="3"
                placeholder="Describe the goods/services sold by this business..."
                :class="[
                  'w-full rounded-xl border p-3 text-[1.3rem] text-[#1B1B19] focus:outline-none',
                  stepErrors.profile.businessDescription
                    ? 'border-rose-400 bg-rose-50 focus:border-rose-500'
                    : 'border-slate-200 focus:border-primary'
                ]"
              />
              <p v-if="stepErrors.profile.businessDescription" class="text-[1.2rem] text-rose-600">
                {{ stepErrors.profile.businessDescription }}
              </p>
            </div>

            <!-- CAC Document Upload -->
            <div v-if="form.businessProfile.businessType === 'registered'" class="flex flex-col gap-y-[0.6rem] border-t border-slate-100 pt-4">
              <label class="font-[600] text-[1.3rem] text-[#0F172A] flex items-center justify-between">
                <span>CAC Registration Document <span class="text-red-500">*</span></span>
                <span v-if="uploadingDoc === 'cac'" class="text-[1.2rem] text-primary">Uploading...</span>
              </label>
              <div class="flex items-center gap-3">
                <p
                  :class="[
                    'flex-1 h-12 rounded-xl border px-4 text-[1.3rem] flex items-center',
                    stepErrors.profile.cacDocumentFileId
                      ? 'border-rose-400 bg-rose-50 text-rose-700'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  ]"
                >
                  {{ documentStatus('cac', props.merchant?.cacDocumentOnFile) }}
                </p>
                <label class="h-12 px-4 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer flex items-center gap-2 text-[1.3rem] font-semibold text-slate-700">
                  <span class="material-symbols-outlined text-[1.8rem]">upload_file</span>
                  <span>Upload</span>
                  <input type="file" class="hidden" accept=".pdf,.png,.jpg,.jpeg" @change="uploadFile($event, 'cac')" >
                </label>
              </div>
              <p v-if="stepErrors.profile.cacDocumentFileId" class="text-[1.2rem] text-rose-600">
                {{ stepErrors.profile.cacDocumentFileId }}
              </p>
            </div>
          </div>

          <!-- TAB 2: Business Contact -->
          <div v-show="activeTab === 'contact'" class="space-y-[1.6rem]">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-[1.6rem]">
              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">
                  Primary Phone Number <span class="text-red-500">*</span>
                </label>
                <input
                  v-model="form.businessContact.businessPrimaryPhoneNumber"
                  type="text"
                  placeholder="e.g. +2348012345678"
                  :class="inputClass(stepErrors.contact.businessPrimaryPhoneNumber)"
                >
                <p v-if="stepErrors.contact.businessPrimaryPhoneNumber" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.contact.businessPrimaryPhoneNumber }}
                </p>
              </div>

              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">Secondary Phone Number</label>
                <input
                  v-model="form.businessContact.businessSecondaryPhoneNumber"
                  type="text"
                  placeholder="Optional alternate phone"
                  :class="inputClass(stepErrors.contact.businessSecondaryPhoneNumber)"
                >
                <p v-if="stepErrors.contact.businessSecondaryPhoneNumber" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.contact.businessSecondaryPhoneNumber }}
                </p>
              </div>

              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">Support Email Address</label>
                <input
                  v-model="form.businessContact.businessSupportEmailAddress"
                  type="email"
                  placeholder="support@merchant.com"
                  :class="inputClass(stepErrors.contact.businessSupportEmailAddress)"
                >
                <p v-if="stepErrors.contact.businessSupportEmailAddress" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.contact.businessSupportEmailAddress }}
                </p>
              </div>

              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">General Email Address</label>
                <input
                  v-model="form.businessContact.businessGeneralEmailAddress"
                  type="email"
                  placeholder="hello@merchant.com"
                  :class="inputClass(stepErrors.contact.businessGeneralEmailAddress)"
                >
                <p v-if="stepErrors.contact.businessGeneralEmailAddress" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.contact.businessGeneralEmailAddress }}
                </p>
              </div>

              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">Country</label>
                <input
                  v-model="form.businessContact.businessCountry"
                  type="text"
                  placeholder="Nigeria"
                  :class="inputClass(stepErrors.contact.businessCountry)"
                >
                <p v-if="stepErrors.contact.businessCountry" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.contact.businessCountry }}
                </p>
              </div>

              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">State</label>
                <input
                  v-model="form.businessContact.businessState"
                  type="text"
                  placeholder="Lagos"
                  :class="inputClass(stepErrors.contact.businessState)"
                >
                <p v-if="stepErrors.contact.businessState" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.contact.businessState }}
                </p>
              </div>

              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">City</label>
                <input
                  v-model="form.businessContact.businessCity"
                  type="text"
                  placeholder="Ikeja"
                  :class="inputClass(stepErrors.contact.businessCity)"
                >
                <p v-if="stepErrors.contact.businessCity" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.contact.businessCity }}
                </p>
              </div>
            </div>

            <div class="flex flex-col gap-y-[0.6rem]">
              <label class="font-[600] text-[1.3rem] text-[#0F172A]">Business Address</label>
              <input
                v-model="form.businessContact.businessAddress"
                type="text"
                placeholder="12 Allen Avenue, Ikeja, Lagos"
                :class="inputClass(stepErrors.contact.businessAddress)"
              >
              <p v-if="stepErrors.contact.businessAddress" class="text-[1.2rem] text-rose-600">
                {{ stepErrors.contact.businessAddress }}
              </p>
            </div>
          </div>

          <!-- TAB 3: Owner KYC -->
          <div v-show="activeTab === 'kyc'" class="space-y-[1.6rem]">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-[1.6rem]">
              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">
                  First Name <span class="text-red-500">*</span>
                </label>
                <input
                  v-model="form.ownerKyc.firstName"
                  type="text"
                  placeholder="First name"
                  :class="inputClass(stepErrors.kyc.firstName)"
                >
                <p v-if="stepErrors.kyc.firstName" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.kyc.firstName }}
                </p>
              </div>

              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">
                  Last Name <span class="text-red-500">*</span>
                </label>
                <input
                  v-model="form.ownerKyc.lastName"
                  type="text"
                  placeholder="Last name"
                  :class="inputClass(stepErrors.kyc.lastName)"
                >
                <p v-if="stepErrors.kyc.lastName" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.kyc.lastName }}
                </p>
              </div>

              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">
                  Owner Phone Number <span class="text-red-500">*</span>
                </label>
                <input
                  v-model="form.ownerKyc.phoneNumber"
                  type="text"
                  placeholder="e.g. +2348012345678"
                  :class="inputClass(stepErrors.kyc.phoneNumber)"
                >
                <p v-if="stepErrors.kyc.phoneNumber" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.kyc.phoneNumber }}
                </p>
              </div>

              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">Date of Birth</label>
                <input
                  v-model="form.ownerKyc.dateOfBirth"
                  type="date"
                  :class="inputClass(stepErrors.kyc.dateOfBirth)"
                >
                <p v-if="stepErrors.kyc.dateOfBirth" class="text-[1.2rem] text-rose-600">
                  {{ stepErrors.kyc.dateOfBirth }}
                </p>
              </div>

              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">Nationality</label>
                <input
                  v-model="form.ownerKyc.nationality"
                  type="text"
                  placeholder="Nigerian"
                  :class="inputClass(stepErrors.kyc.nationality)"
                >
              </div>

              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">ID Type</label>
                <select
                  v-model="form.ownerKyc.idType"
                  :class="[inputClass(stepErrors.kyc.idType), 'bg-white']"
                >
                  <option value="">Select ID Type</option>
                  <option value="NATIONAL_ID">National ID / NIN</option>
                  <option value="PASSPORT">International Passport</option>
                  <option value="DRIVERS_LICENSE">Driver's License</option>
                  <option value="VOTERS_CARD">Voter's Card</option>
                </select>
              </div>

              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A]">ID Number</label>
                <input
                  v-model="form.ownerKyc.idNumber"
                  type="text"
                  :placeholder="props.merchant?.owner?.idNumber ? `On file: ${props.merchant.owner.idNumber}. Leave blank to keep it` : 'ID document number'"
                  :class="inputClass(stepErrors.kyc.idNumber)"
                >
              </div>
            </div>

            <div class="flex flex-col gap-y-[0.6rem]">
              <label class="font-[600] text-[1.3rem] text-[#0F172A]">
                Residential Address <span class="text-red-500">*</span>
              </label>
              <input
                v-model="form.ownerKyc.address"
                type="text"
                placeholder="Residential street address"
                :class="inputClass(stepErrors.kyc.address)"
              >
              <p v-if="stepErrors.kyc.address" class="text-[1.2rem] text-rose-600">
                {{ stepErrors.kyc.address }}
              </p>
            </div>

            <!-- KYC Documents -->
            <div class="space-y-[1.2rem] border-t border-slate-100 pt-4">
              <!-- ID Document -->
              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A] flex items-center justify-between">
                  <span>ID Document</span>
                  <span v-if="uploadingDoc === 'idDoc'" class="text-[1.2rem] text-primary">Uploading...</span>
                </label>
                <div class="flex items-center gap-3">
                  <p class="flex-1 h-12 rounded-xl border border-slate-200 bg-slate-50 px-4 text-[1.3rem] text-slate-600 flex items-center">
                    {{ documentStatus('idDoc', props.merchant?.owner?.idDocumentOnFile) }}
                  </p>
                  <label class="h-12 px-4 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer flex items-center gap-2 text-[1.3rem] font-semibold text-slate-700">
                    <span class="material-symbols-outlined text-[1.8rem]">upload_file</span>
                    <span>Upload</span>
                    <input type="file" class="hidden" accept=".pdf,.png,.jpg,.jpeg" @change="uploadFile($event, 'idDoc')" >
                  </label>
                </div>
              </div>

              <!-- Selfie / Profile Photo -->
              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A] flex items-center justify-between">
                  <span>Owner Selfie / Photo</span>
                  <span v-if="uploadingDoc === 'profile'" class="text-[1.2rem] text-primary">Uploading...</span>
                </label>
                <div class="flex items-center gap-3">
                  <p class="flex-1 h-12 rounded-xl border border-slate-200 bg-slate-50 px-4 text-[1.3rem] text-slate-600 flex items-center">
                    {{ documentStatus('profile', props.merchant?.owner?.profileImageOnFile) }}
                  </p>
                  <label class="h-12 px-4 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer flex items-center gap-2 text-[1.3rem] font-semibold text-slate-700">
                    <span class="material-symbols-outlined text-[1.8rem]">upload_file</span>
                    <span>Upload</span>
                    <input type="file" class="hidden" accept=".png,.jpg,.jpeg" @change="uploadFile($event, 'profile')" >
                  </label>
                </div>
              </div>

              <!-- Proof of Address -->
              <div class="flex flex-col gap-y-[0.6rem]">
                <label class="font-[600] text-[1.3rem] text-[#0F172A] flex items-center justify-between">
                  <span>Proof of Address Document</span>
                  <span v-if="uploadingDoc === 'proof'" class="text-[1.2rem] text-primary">Uploading...</span>
                </label>
                <div class="flex items-center gap-3">
                  <p class="flex-1 h-12 rounded-xl border border-slate-200 bg-slate-50 px-4 text-[1.3rem] text-slate-600 flex items-center">
                    {{ documentStatus('proof', props.merchant?.owner?.proofOfAddressOnFile) }}
                  </p>
                  <label class="h-12 px-4 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer flex items-center gap-2 text-[1.3rem] font-semibold text-slate-700">
                    <span class="material-symbols-outlined text-[1.8rem]">upload_file</span>
                    <span>Upload</span>
                    <input type="file" class="hidden" accept=".pdf,.png,.jpg,.jpeg" @change="uploadFile($event, 'proof')" >
                  </label>
                </div>
              </div>
            </div>
          </div>

          <!-- Bottom Actions -->
          <div class="flex items-center justify-between pt-[1.6rem] border-t border-[#E2E8F0]">
            <div>
              <button
                v-if="activeTab !== 'profile'"
                type="button"
                class="px-[1.6rem] py-[0.8rem] rounded-[8px] border border-slate-300 text-[1.3rem] font-[600] text-slate-700 hover:bg-slate-50"
                @click="goToPrevTab"
              >
                Previous Tab
              </button>
            </div>

            <div class="flex items-center gap-[1.2rem]">
              <button
                type="button"
                class="h-[44px] px-[2rem] rounded-[8px] border border-[#CBD5E1] text-[1.4rem] font-[600] text-[#475569] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                @click="handleClose(close)"
              >
                Cancel
              </button>

              <button
                v-if="activeTab !== 'kyc'"
                type="button"
                class="h-[44px] px-[2.4rem] rounded-[8px] bg-primary text-white text-[1.4rem] font-[700] hover:bg-primary/90 transition-colors cursor-pointer flex items-center gap-[0.6rem]"
                @click="goToNextTab"
              >
                <span>Next</span>
                <span class="material-symbols-outlined text-[1.8rem]">arrow_forward</span>
              </button>

              <button
                v-else
                type="submit"
                :disabled="isSubmitting"
                class="h-[44px] px-[2.4rem] rounded-[8px] bg-emerald-600 text-white text-[1.4rem] font-[700] hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-[0.6rem]"
              >
                <span v-if="isSubmitting" class="animate-spin material-symbols-outlined text-[1.8rem]">progress_activity</span>
                <span v-else class="material-symbols-outlined text-[1.8rem]">send</span>
                <span>{{ isSubmitting ? 'Submitting Compliance...' : 'Submit Compliance' }}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  </vue-final-modal>
</template>

<script setup>
import { computed, ref, reactive, watch } from 'vue'
import { VueFinalModal } from 'vue-final-modal'
import { useAdminMerchantsStore } from '~/stores/adminMerchants.store.js'
import { useToastStore } from '~/stores/toast.store.js'
import { handleCredentialUpload } from '~/utils/helpers.js'
import {
  staffCompliancePayloadSchema,
  validateStaffComplianceStep,
} from '~/schemas/complianceSchema'

const props = defineProps({
  tenantId: { type: String, required: true },
  merchant: { type: Object, default: null },
})

const emit = defineEmits(['completed', 'closed'])

const adminMerchantsStore = useAdminMerchantsStore()
const toastStore = useToastStore()

const tabs = [
  { id: 'profile', label: '1. Business Profile', icon: 'storefront' },
  { id: 'contact', label: '2. Business Contact', icon: 'contact_mail' },
  { id: 'kyc', label: '3. Owner KYC', icon: 'person' },
]
const tabOrder = ['profile', 'contact', 'kyc']

const activeTab = ref('profile')
const isSubmitting = ref(false)
const uploadedNames = reactive({ cac: '', idDoc: '', profile: '', proof: '' })
const uploadingDoc = ref('')
const stepErrors = reactive({ profile: {}, contact: {}, kyc: {} })
const attemptedSteps = reactive({ profile: false, contact: false, kyc: false })

const form = reactive({
  businessProfile: {
    businessTradingName: '',
    businessType: 'starter',
    businessRegistrationNumber: '',
    website: '',
    businessDescription: '',
    industry: '',
    businessTaxIdNumber: '',
    businessExpectedMonthlyIncome: '',
    businessState: '',
    businessCountry: 'Nigeria',
    businessCity: '',
    businessAddress: '',
    cacDocumentFileId: '',
    staffSize: '',
  },
  businessContact: {
    businessCountry: 'Nigeria',
    businessState: '',
    businessCity: '',
    businessAddress: '',
    businessPrimaryPhoneNumber: '',
    businessSecondaryPhoneNumber: '',
    businessSupportEmailAddress: '',
    businessGeneralEmailAddress: '',
  },
  ownerKyc: {
    fullName: '',
    firstName: '',
    lastName: '',
    phoneNumber: '',
    address: '',
    idNumber: '',
    dateOfBirth: '',
    nationality: 'Nigerian',
    idType: '',
    idDocumentFileId: '',
    profileFileId: '',
    proofOfAddressFileId: '',
  },
})

function inputClass(error) {
  return [
    'h-12 rounded-xl border px-4 text-[1.3rem] text-[#1B1B19] focus:outline-none',
    error
      ? 'border-rose-400 bg-rose-50 focus:border-rose-500'
      : 'border-slate-200 focus:border-primary',
  ]
}

function stepErrorCount(stepId) {
  return Object.keys(stepErrors[stepId] || {}).length
}

const currentStepErrorCount = computed(() => stepErrorCount(activeTab.value))

function getStepData(stepId) {
  if (stepId === 'profile') {
    return {
      ...form.businessProfile,
      hasExistingCacDocument: Boolean(props.merchant?.cacDocumentOnFile),
    }
  }
  if (stepId === 'contact') {
    return { ...form.businessContact }
  }
  return { ...form.ownerKyc }
}

function validateStep(stepId) {
  attemptedSteps[stepId] = true
  const result = validateStaffComplianceStep(stepId, getStepData(stepId))
  stepErrors[stepId] = result.errors
  return result.success
}

function resetValidation() {
  for (const stepId of tabOrder) {
    stepErrors[stepId] = {}
    attemptedSteps[stepId] = false
  }
}

watch(
  () => ({ ...form.businessProfile }),
  () => {
    if (attemptedSteps.profile) validateStep('profile')
  },
  { deep: true }
)

watch(
  () => ({ ...form.businessContact }),
  () => {
    if (attemptedSteps.contact) validateStep('contact')
  },
  { deep: true }
)

watch(
  () => ({ ...form.ownerKyc }),
  () => {
    if (attemptedSteps.kyc) validateStep('kyc')
  },
  { deep: true }
)

function populateForm(m) {
  if (!m) return
  resetValidation()
  form.businessProfile.businessTradingName = m.businessTradingName || ''
  form.businessProfile.businessType = m.businessType ? m.businessType.toLowerCase() : 'starter'
  form.businessProfile.businessRegistrationNumber = m.businessRegistrationNumber || ''
  form.businessProfile.website = m.website || ''
  form.businessProfile.businessDescription = m.businessDescription || ''
  form.businessProfile.industry = m.industry || ''
  form.businessProfile.businessTaxIdNumber = m.businessTaxIdNumber || ''
  form.businessProfile.businessExpectedMonthlyIncome = m.businessExpectedMonthlyIncome ? String(m.businessExpectedMonthlyIncome) : ''
  form.businessProfile.businessState = m.businessState || ''
  form.businessProfile.businessCountry = m.businessCountry || 'Nigeria'
  form.businessProfile.businessCity = m.businessCity || ''
  form.businessProfile.businessAddress = m.businessAddress || ''
  form.businessProfile.cacDocumentFileId = m.cacDocumentFileId || ''
  form.businessProfile.staffSize = m.staffSize || ''

  form.businessContact.businessCountry = m.businessCountry || 'Nigeria'
  form.businessContact.businessState = m.businessState || ''
  form.businessContact.businessCity = m.businessCity || ''
  form.businessContact.businessAddress = m.businessAddress || ''
  form.businessContact.businessPrimaryPhoneNumber = m.businessPrimaryPhoneNumber || ''
  form.businessContact.businessSecondaryPhoneNumber = m.businessSecondaryPhoneNumber || ''
  form.businessContact.businessSupportEmailAddress = m.businessSupportEmailAddress || ''
  form.businessContact.businessGeneralEmailAddress = m.businessGeneralEmailAddress || ''

  if (m.owner) {
    form.ownerKyc.fullName = m.owner.fullName || ''
    form.ownerKyc.firstName = m.owner.firstName || (m.owner.fullName ? m.owner.fullName.split(' ')[0] : '')
    form.ownerKyc.lastName = m.owner.lastName || (m.owner.fullName ? m.owner.fullName.split(' ').slice(1).join(' ') : '')
    form.ownerKyc.phoneNumber = m.owner.phoneNumber || ''
    form.ownerKyc.address = m.owner.address || ''
    // The stored number is masked in responses, so the field starts empty and a blank value keeps the current number.
    form.ownerKyc.idNumber = ''
    form.ownerKyc.dateOfBirth = m.owner.dob || ''
    form.ownerKyc.nationality = m.owner.nationality || 'Nigerian'
    form.ownerKyc.idType = m.owner.idType || ''
    form.ownerKyc.idDocumentFileId = m.owner.idDocumentFileId || ''
    form.ownerKyc.profileFileId = m.owner.profileFileId || ''
    form.ownerKyc.proofOfAddressFileId = m.owner.proofOfAddressFileId || ''
  }
}

watch(
  () => props.merchant,
  (newM) => {
    if (newM) populateForm(newM)
  },
  { immediate: true }
)

function selectTab(targetId) {
  const currentIndex = tabOrder.indexOf(activeTab.value)
  const targetIndex = tabOrder.indexOf(targetId)
  if (targetIndex <= currentIndex) {
    activeTab.value = targetId
    return
  }
  for (let i = currentIndex; i < targetIndex; i++) {
    const stepId = tabOrder[i]
    if (!validateStep(stepId)) {
      activeTab.value = stepId
      return
    }
  }
  activeTab.value = targetId
}

function goToNextTab() {
  if (!validateStep(activeTab.value)) return
  if (activeTab.value === 'profile') activeTab.value = 'contact'
  else if (activeTab.value === 'contact') activeTab.value = 'kyc'
}

function goToPrevTab() {
  if (activeTab.value === 'kyc') activeTab.value = 'contact'
  else if (activeTab.value === 'contact') activeTab.value = 'profile'
}

const purposeByType = { cac: 'cac_document', idDoc: 'id_document', profile: 'selfie', proof: 'proof_of_address' }

function documentStatus(type, onFile) {
  if (uploadedNames[type]) return `New file ready: ${uploadedNames[type]}`
  return onFile ? 'A document is on file. Upload a file to replace it.' : 'No document uploaded yet'
}

async function uploadFile(e, type) {
  uploadingDoc.value = type
  try {
    const stored = await handleCredentialUpload(e, purposeByType[type], props.tenantId)
    if (stored) {
      if (type === 'cac') form.businessProfile.cacDocumentFileId = stored.id
      else if (type === 'idDoc') form.ownerKyc.idDocumentFileId = stored.id
      else if (type === 'profile') form.ownerKyc.profileFileId = stored.id
      else if (type === 'proof') form.ownerKyc.proofOfAddressFileId = stored.id
      uploadedNames[type] = stored.name
      toastStore.success('File uploaded successfully', '')
    }
  } catch {
    toastStore.error('File upload failed', '')
  } finally {
    uploadingDoc.value = ''
  }
}

function handleClose(close) {
  resetValidation()
  activeTab.value = 'profile'
  if (close && typeof close === 'function') {
    close()
  }
  emit('closed')
}

async function handleSubmit(close) {
  if (isSubmitting.value) return

  // Validate every step in order and jump to the first failing step
  let firstInvalidStep = null
  for (const stepId of tabOrder) {
    if (!validateStep(stepId) && !firstInvalidStep) {
      firstInvalidStep = stepId
    }
  }
  if (firstInvalidStep) {
    activeTab.value = firstInvalidStep
    return
  }

  isSubmitting.value = true
  try {
    const payload = staffCompliancePayloadSchema.parse({
      businessProfile: {
        ...form.businessProfile,
        businessState: form.businessContact.businessState || form.businessProfile.businessState,
        hasExistingCacDocument: Boolean(props.merchant?.cacDocumentOnFile),
      },
      businessContact: { ...form.businessContact },
      ownerKyc: {
        ...form.ownerKyc,
        fullName: form.ownerKyc.fullName || `${form.ownerKyc.firstName} ${form.ownerKyc.lastName}`.trim(),
      },
    })

    await adminMerchantsStore.completeCompliance(props.tenantId, payload)
    emit('completed')
    handleClose(close)
  } catch {
    // Handled by global fetch interceptor
  } finally {
    isSubmitting.value = false
  }
}
</script>
