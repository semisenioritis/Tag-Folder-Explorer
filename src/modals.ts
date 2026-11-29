import { Modal, App, Notice } from "obsidian";
import { logger } from "./utils/logger";
import { errorMessage } from "./types/result";
import { InvalidNameError } from "./utils/nameValidation";

/**
 * Runs a confirm handler for a modal. The handler may be async. The confirm button is disabled while
 * it runs, so a second click cannot start it twice. The modal closes when the handler succeeds. When
 * it fails (throws or rejects) the modal stays open, so the user can fix the input, and a notice
 * shows the reason. A message for an unsafe name is shown as written. Any other failure is shown
 * after "Action failed:".
 */
async function confirmThenClose(
	modal: Modal,
	confirmBtn: HTMLButtonElement,
	handler: () => void | Promise<void>,
): Promise<void> {
	confirmBtn.disabled = true;
	try {
		await handler();
		modal.close();
	} catch (error) {
		if (error instanceof InvalidNameError) {
			// not a fault: the user typed a name that is not allowed
			new Notice(error.message);
		} else {
			logger.error("Modal action failed:", error);
			new Notice(`Action failed: ${errorMessage(error)}`);
		}
		confirmBtn.disabled = false;
	}
}

interface ModalConfig {
	confirmText?: string;
	cancelText?: string;
	placeholder?: string;
	textboxText?: string;
	confirmButton?: string;

	onOpen?: () => void;
	onClose?: () => void;

	onConfirm: (inputValue?: string) => void | Promise<void>;
	onCancel: () => void;
}

export class InputModal extends Modal {
	config: ModalConfig;
	inputEl!: HTMLInputElement;

	constructor(app: App, config: ModalConfig) {
		super(app);
		this.config = config;
	}

	onOpen() {
		this.config.onOpen?.();

		const { contentEl } = this;

		this.setTitle(this.config.confirmText ?? "");

		// Input field
		this.inputEl = contentEl.createEl("input", {
			type: "text",
			placeholder: this.config.placeholder ?? "Enter value",
			value: this.config.textboxText ?? "",
		});

		this.inputEl.addClass("modal-input");

		this.inputEl.addEventListener("keydown", (event) => {
			if (event.key === "Enter") {
				confirmBtn.click();
			}
		});

		const buttonContainer = contentEl.createDiv();

		buttonContainer.addClass("modal-button-container");

		// Confirm button
		const confirmBtn = buttonContainer.createEl("button", {
			text: this.config.confirmText ?? "Confirm",
		});

		confirmBtn.addClass("modal-left-button");

		confirmBtn.onclick = () => {
			const value = this.inputEl.value;
			void confirmThenClose(this, confirmBtn, () => this.config.onConfirm(value));
		};

		// Cancel button
		const cancelBtn = buttonContainer.createEl("button", {
			text: this.config.cancelText ?? "Cancel",
		});

		cancelBtn.addClass("modal-right-button");

		cancelBtn.onclick = () => {
			this.config.onCancel();
			this.close();
		};
	}

	onClose() {
		this.config.onClose?.();
		this.contentEl.empty();
	}
}

export class ConfirmationModal extends Modal {
	config: ModalConfig;

	constructor(app: App, config: ModalConfig) {
		super(app);
		this.config = config;
	}

	onOpen() {
		this.config.onOpen?.();

		const { contentEl } = this;

		this.setTitle(this.config.confirmText ?? "");

		const buttonContainer = contentEl.createDiv();

		buttonContainer.addClass("modal-button-container");

		// Confirm button
		const confirmBtn = buttonContainer.createEl("button", {
			text: this.config.confirmButton ?? "Confirm",
		});

		confirmBtn.addClass("modal-left-button");

		confirmBtn.onclick = () => {
			void confirmThenClose(this, confirmBtn, () => this.config.onConfirm());
		};

		// Cancel button
		const cancelBtn = buttonContainer.createEl("button", {
			text: this.config.cancelText ?? "Cancel",
		});

		cancelBtn.addClass("modal-right-button");

		cancelBtn.onclick = () => {
			this.config.onCancel();
			this.close();
		};
	}

	onClose() {
		this.config.onClose?.();
		this.contentEl.empty();
	}
}

interface SingleSelectModalConfig {
	title?: string;
	body?: string;
	options: string[];
	initialValue?: string;
	confirmButtonText?: string;
	cancelButtonText?: string;

	onOpen?: () => void;
	onClose?: () => void;

	onConfirm: (selectedValue: string) => void | Promise<void>;
	onCancel: () => void;
}

export class SingleSelectModal extends Modal {
	config: SingleSelectModalConfig;
	selectEl!: HTMLSelectElement;

	constructor(app: App, config: SingleSelectModalConfig) {
		super(app);
		this.config = config;
	}

	onOpen() {
		this.config.onOpen?.();

		const { contentEl } = this;

		this.setTitle(this.config.title ?? "Select an option");

		contentEl.createDiv({
			text: this.config.body ?? "",
			cls: "tag-folder-modal-body",
		});

		// Select dropdown
		this.selectEl = contentEl.createEl("select");

		this.selectEl.addClass("modal-input");

		this.config.options.forEach((optionText) => {
			const optionEl = this.selectEl.createEl("option", {
				text: optionText,
				value: optionText,
			});
			if (optionText === this.config.initialValue) {
				optionEl.selected = true;
			}
		});

		const buttonContainer = contentEl.createDiv();

		buttonContainer.addClass("modal-button-container");

		// Confirm button
		const confirmBtn = buttonContainer.createEl("button", {
			text: this.config.confirmButtonText ?? "Confirm",
		});

		confirmBtn.addClass("modal-left-button");

		confirmBtn.onclick = () => {
			const value = this.selectEl.value;
			void confirmThenClose(this, confirmBtn, () => this.config.onConfirm(value));
		};

		// Cancel button
		const cancelBtn = buttonContainer.createEl("button", {
			text: this.config.cancelButtonText ?? "Cancel",
		});

		cancelBtn.addClass("modal-right-button");

		cancelBtn.onclick = () => {
			this.config.onCancel();
			this.close();
		};
	}

	onClose() {
		this.config.onClose?.();
		this.contentEl.empty();
	}
}
