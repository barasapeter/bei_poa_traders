// /static/scripts/update_profile.js - Fixed ID image update issue
(function() {
    const form = document.getElementById('updateProfileForm');
    const idInput = document.getElementById('idNumber');
    const nameInput = document.getElementById('name');
    const passInput = document.getElementById('password');
    const confirmInput = document.getElementById('confirmPassword');
    const mainPhoneInput = document.getElementById('mainPhone');
    const otherPhoneInput = document.getElementById('otherPhone');
    const emailInput = document.getElementById('email');
    const addressInput = document.getElementById('address');
    const idImageInput = document.getElementById('idImageInput');
    const idImagePreview = document.getElementById('idImagePreview');
    const idImagePreviewImg = document.getElementById('idImagePreviewImg');
    const submitBtn = document.getElementById('submitBtn');
    const errorBox = document.getElementById('errorBox');
    const errorMsg = document.getElementById('errorMessage');
    const successBox = document.getElementById('successBox');
    const successMsg = document.getElementById('successMessage');
    const toggleBtn = document.getElementById('togglePassword');
    const propertiesToggle = document.getElementById('propertiesToggle');
    const propertiesContent = document.getElementById('propertiesContent');
    const toggleIcon = document.getElementById('toggleIcon');
    const passwordToggle = document.getElementById('passwordToggle');
    const passwordContent = document.getElementById('passwordContent');
    const passwordToggleIcon = document.getElementById('passwordToggleIcon');
    const editAvatarBtn = document.getElementById('editAvatarBtn');
    const avatarModal = document.getElementById('avatarModal');
    const modalClose = document.getElementById('modalClose');
    const imageInput = document.getElementById('imageInput');
    const uploadArea = document.getElementById('uploadArea');
    const cropperContainer = document.getElementById('cropperContainer');
    const imageToCrop = document.getElementById('imageToCrop');
    const cropperActions = document.getElementById('cropperActions');
    const cancelCrop = document.getElementById('cancelCrop');
    const applyCrop = document.getElementById('applyCrop');
    const profileAvatar = document.getElementById('profileAvatar');
    const currentIdImage = document.getElementById('currentIdImage');
    const replaceIdImageBtn = document.getElementById('replaceIdImageBtn');
    const cancelReplaceBtn = document.getElementById('cancelReplaceBtn');
    const idImageUploadContainer = document.getElementById('idImageUploadContainer');
    const idImageDisplay = document.getElementById('idImageDisplay');
    const idImageViewModal = document.getElementById('idImageViewModal');
    const idImageModalImg = document.getElementById('idImageModalImg');
    const idImageModalClose = document.getElementById('idImageModalClose');

    function syncModalScrollLock() {
        const open = Boolean(document.querySelector('.modal-overlay.active'));
        document.documentElement.classList.toggle('dialog-open', open);
        document.body.classList.toggle('dialog-open', open);
    }
    const idUploadArea = document.getElementById('idUploadArea');

    let cropper = null;
    let croppedImageData = null;
    let idImageData = null;
    let passwordOpen = window.IS_INACTIVE === true;
    let propertiesOpen = false;

    if (passwordOpen) {
        passwordContent.classList.add('open');
        passwordToggleIcon.classList.remove('fa-chevron-right');
        passwordToggleIcon.classList.add('fa-chevron-down');
    }

    // Get existing properties from hidden script tag
    let existingProps = {};
    try {
        const propsElement = document.getElementById('existingProperties');
        if (propsElement) {
            existingProps = JSON.parse(propsElement.textContent || '{}');
        }
    } catch (e) {
        console.warn('Could not parse existing properties, using empty object:', e);
        existingProps = {};
    }

    // ID Image click to view
    if (currentIdImage) {
        currentIdImage.addEventListener('click', function() {
            idImageModalImg.src = window.ID_IMAGE_URL;
            idImageViewModal.classList.add('active');
            syncModalScrollLock();
        });
    }

    // ID Image modal close
    idImageModalClose.addEventListener('click', function() {
        idImageViewModal.classList.remove('active');
        syncModalScrollLock();
    });

    idImageViewModal.addEventListener('click', function(e) {
        if (e.target === this) {
            idImageViewModal.classList.remove('active');
            syncModalScrollLock();
        }
    });

    // Replace ID Image button - trigger file input
    if (replaceIdImageBtn) {
        replaceIdImageBtn.addEventListener('click', function() {
            if (idImageInput) {
                idImageInput.click();
            }
        });
    }

    // Cancel replace - reset everything
    if (cancelReplaceBtn) {
        cancelReplaceBtn.addEventListener('click', function() {
            if (idImageDisplay) idImageDisplay.style.display = 'flex';
            if (idImageUploadContainer) idImageUploadContainer.style.display = 'none';
            idImageData = null;
            if (idImageInput) {
                idImageInput.value = '';
                idImagePreview.style.display = 'none';
            }
        });
    }

    // Click on upload area triggers file input
    if (idUploadArea) {
        idUploadArea.addEventListener('click', function(e) {
            if (idImageInput) {
                idImageInput.click();
            }
        });
    }

    // Password collapse
    passwordToggle.addEventListener('click', function() {
        if (window.IS_INACTIVE === true) return;
        passwordOpen = !passwordOpen;
        if (passwordOpen) {
            passwordContent.classList.add('open');
            passwordToggleIcon.classList.remove('fa-chevron-right');
            passwordToggleIcon.classList.add('fa-chevron-down');
        } else {
            passwordContent.classList.remove('open');
            passwordToggleIcon.classList.remove('fa-chevron-down');
            passwordToggleIcon.classList.add('fa-chevron-right');
        }
    });

    // Properties collapse
    propertiesToggle.addEventListener('click', function() {
        propertiesOpen = !propertiesOpen;
        if (propertiesOpen) {
            propertiesContent.classList.add('open');
            toggleIcon.classList.remove('fa-chevron-right');
            toggleIcon.classList.add('fa-chevron-down');
        } else {
            propertiesContent.classList.remove('open');
            toggleIcon.classList.remove('fa-chevron-down');
            toggleIcon.classList.add('fa-chevron-right');
        }
    });

    // Password visibility toggle
    toggleBtn.addEventListener('click', function() {
        const type = passInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passInput.setAttribute('type', type);
        this.querySelector('i').classList.toggle('fa-eye');
        this.querySelector('i').classList.toggle('fa-eye-slash');
    });

    // Avatar modal
    editAvatarBtn.addEventListener('click', function() {
        avatarModal.classList.add('active');
        syncModalScrollLock();
    });

    modalClose.addEventListener('click', function() {
        closeModal();
    });

    avatarModal.addEventListener('click', function(e) {
        if (e.target === this) {
            closeModal();
        }
    });

    function closeModal() {
        avatarModal.classList.remove('active');
        syncModalScrollLock();
        if (cropper) {
            cropper.destroy();
            cropper = null;
        }
        cropperContainer.style.display = 'none';
        cropperActions.style.display = 'none';
        uploadArea.style.display = 'block';
        imageToCrop.src = '';
        imageInput.value = '';
    }

    imageInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                showError('Image size must be less than 5MB.');
                return;
            }
            const reader = new FileReader();
            reader.onload = function(event) {
                imageToCrop.src = event.target.result;
                uploadArea.style.display = 'none';
                cropperContainer.style.display = 'block';
                cropperActions.style.display = 'flex';
                if (cropper) {
                    cropper.destroy();
                }
                cropper = new Cropper(imageToCrop, {
                    aspectRatio: 1,
                    viewMode: 1,
                    dragMode: 'move',
                    autoCropArea: 0.8,
                    cropBoxResizable: true,
                    cropBoxMovable: true,
                });
            };
            reader.readAsDataURL(file);
        }
    });

    cancelCrop.addEventListener('click', function() {
        closeModal();
    });

    applyCrop.addEventListener('click', function() {
        if (cropper) {
            const canvas = cropper.getCroppedCanvas({
                width: 300,
                height: 300,
            });
            croppedImageData = canvas.toDataURL('image/jpeg', 0.9);
            profileAvatar.src = croppedImageData;
            closeModal();
            console.log('Avatar image cropped and ready for upload');
        }
    });

    // ID Image upload handler
    if (idImageInput) {
        idImageInput.addEventListener('change', function(e) {
            const file = e.target.files[0];
            if (file) {
                if (file.size > 5 * 1024 * 1024) {
                    showError('ID image size must be less than 5MB.');
                    this.value = '';
                    idImagePreview.style.display = 'none';
                    return;
                }
                
                const reader = new FileReader();
                reader.onload = function(event) {
                    idImageData = event.target.result;
                    idImagePreviewImg.src = idImageData;
                    idImagePreview.style.display = 'block';
                    
                    // Hide display, show upload container with preview
                    if (idImageDisplay) idImageDisplay.style.display = 'none';
                    if (idImageUploadContainer) {
                        idImageUploadContainer.style.display = 'block';
                        // Hide the upload area inside container since we have preview
                        const uploadAreaInside = idImageUploadContainer.querySelector('.replace-upload-area');
                        if (uploadAreaInside) uploadAreaInside.style.display = 'none';
                    }
                    console.log('ID image uploaded and ready for upload');
                };
                reader.readAsDataURL(file);
            } else {
                idImagePreview.style.display = 'none';
                idImageData = null;
            }
        });
    }

    // Function to update ID image display with new URL
    function updateIdImageDisplay(newUrl) {
        // Update the current image in the display
        if (currentIdImage) {
            currentIdImage.src = newUrl;
            // Update the modal image too
            idImageModalImg.src = newUrl;
            // Update the window variable
            window.ID_IMAGE_URL = newUrl;
        }
        
        // Reset the upload state
        if (idImageDisplay) idImageDisplay.style.display = 'flex';
        if (idImageUploadContainer) {
            idImageUploadContainer.style.display = 'none';
            const uploadAreaInside = idImageUploadContainer.querySelector('.replace-upload-area');
            if (uploadAreaInside) uploadAreaInside.style.display = 'flex';
        }
        
        // Clear the preview
        idImagePreview.style.display = 'none';
        idImageData = null;
        if (idImageInput) {
            idImageInput.value = '';
        }
    }

    function showError(message) {
        successBox.classList.remove('show');
        errorMsg.textContent = message || 'An error occurred.';
        errorBox.classList.add('show');
    }

    function showSuccess(message) {
        errorBox.classList.remove('show');
        successMsg.textContent = message || 'Profile updated successfully!';
        successBox.classList.add('show');
        setTimeout(() => {
            successBox.classList.remove('show');
        }, 5000);
    }

    function hideMessages() {
        errorBox.classList.remove('show');
        successBox.classList.remove('show');
    }

    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        hideMessages();

        const name = nameInput.value.trim();
        const idNumber = idInput.value.trim();
        const password = passInput.value.trim();
        const confirmPassword = confirmInput.value.trim();
        const mainPhone = mainPhoneInput.value.trim();
        const otherPhone = otherPhoneInput.value.trim();
        const email = emailInput.value.trim();
        const address = addressInput.value.trim();

        if (idNumber && idNumber.length !== 8) {
            showError('ID number must be exactly 8 characters.');
            return;
        }

        if (password && password.length < 8) {
            showError('Password must be at least 8 characters.');
            return;
        }

        if (password && password !== confirmPassword) {
            showError('Passwords do not match.');
            return;
        }

        const payload = {};

        const originalName = (nameInput.dataset.originalValue || '').trim();
        const originalIdNumber = (idInput.dataset.originalValue || '').trim();
        if (name && name !== originalName) payload.name = name;
        if (idNumber && idNumber !== originalIdNumber) payload.id_number = idNumber;
        if (password) payload.password = password;

        const properties = {};

        if (existingProps && typeof existingProps === 'object') {
            if (existingProps.account) properties.account = existingProps.account;
            if (existingProps.created_by) properties.created_by = existingProps.created_by;
            if (existingProps.temporary_password) properties.temporary_password = existingProps.temporary_password;

            if (existingProps.contacts) {
                properties.contacts = {};
                if (existingProps.contacts.main_phone) properties.contacts.main_phone = existingProps.contacts.main_phone;
                if (existingProps.contacts.other_phone) properties.contacts.other_phone = existingProps.contacts.other_phone;
            }
        }

        if (!properties.contacts) properties.contacts = {};
        if (mainPhone) properties.contacts.main_phone = mainPhone;
        if (otherPhone) properties.contacts.other_phone = otherPhone;
        if (email) properties.email = email;
        if (address) properties.address = address;

        if (properties.contacts && Object.keys(properties.contacts).length === 0) {
            delete properties.contacts;
        }

        if (password) {
            properties.account = 'active';
            if (properties.temporary_password) {
                delete properties.temporary_password;
            }
        }

        if (Object.keys(properties).length > 0) {
            payload.properties = properties;
        }

        if (croppedImageData) {
            payload.avatar_image_data = croppedImageData;
            console.log('Avatar data included in payload');
        }

        if (idImageData) {
            payload.id_image_data = idImageData;
            console.log('ID image data included in payload');
        }

        const attendantUuid = window.ATTENDANT_UUID || '';
        if (!attendantUuid) {
            showError('Unable to identify user. Please refresh and try again.');
            return;
        }

        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="ui-spinner"></span><span>Updating…</span>';

        try {
            console.log('Sending payload:', payload);
            
            const response = await fetch(`/api/v1/attendants/${attendantUuid}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (!response.ok) {
                if (data && data.detail) {
                    showError(data.detail);
                } else {
                    showError('Failed to update profile. Please try again.');
                }
                return;
            }

            if (password) {
                showSuccess('Profile updated successfully! Redirecting to dashboard...');
                setTimeout(() => {
                    window.location.assign('/dashboard');
                }, 700);
                return;
            }

            // Update avatar if changed
            if (data && data.avatar_image_url) {
                profileAvatar.src = data.avatar_image_url;
                // Update the window variable too
                window.AVATAR_URL = data.avatar_image_url;
            }

            // Update ID image if changed - IMMEDIATELY update the DOM
            if (idImageData && data && data.id_image_url) {
                updateIdImageDisplay(data.id_image_url);
                showSuccess('Profile updated successfully! ID image updated.');
            } else {
                showSuccess('Profile updated successfully!');
            }

            setTimeout(() => {
                window.location.assign('/dashboard');
            }, 700);
            
            // Clear cropped image data
            croppedImageData = null;

        } catch (err) {
            console.error('Error:', err);
            showError('Network error. Please check your connection.');
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="fas fa-save"></i> Update Profile';
        }
    });

    idInput.addEventListener('input', hideMessages);
    nameInput.addEventListener('input', hideMessages);
    passInput.addEventListener('input', hideMessages);
    confirmInput.addEventListener('input', hideMessages);
    mainPhoneInput.addEventListener('input', hideMessages);
    otherPhoneInput.addEventListener('input', hideMessages);
    emailInput.addEventListener('input', hideMessages);
    addressInput.addEventListener('input', hideMessages);
})();
