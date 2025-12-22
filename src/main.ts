import { PLAPI, PLExtAPI, PLExtension, PLMainAPI } from "paperlib-api/api";
import { PaperEntity } from "paperlib-api/model";

import { readFile, writeFile } from "fs/promises";
import { PDFDocument } from "pdf-lib";
import { fileURLToPath } from "url";

class RemoveFirstPageExtension extends PLExtension {
  disposeCallbacks: (() => void)[];

  constructor() {
    super({
      id: "paperlib-remove-first-page",
      defaultPreference: {},
    });

    this.disposeCallbacks = [];
  }

  async initialize() {
    await PLExtAPI.extensionPreferenceService.register(this.id, this.defaultPreference);

    PLMainAPI.contextMenuService.registerContextMenu(this.id, [{ id: "remove-first-page", label: "Remove first page" }]);

    this.disposeCallbacks.push(
      PLMainAPI.contextMenuService.on("dataContextMenuFromExtensionsClicked", async (event) => {
        if (event.value.extID == this.id) {
          await this.removePage();
        }
      }),
    );
  }

  private async removePage() {
    const selectedPapers = (await PLAPI.uiStateService.getState("selectedPaperEntities")) as PaperEntity[];

    for (const paper of selectedPapers) {
      const fileURL = await PLAPI.fileService.access(paper.mainURL, true);

      try {
        var filePath = fileURLToPath(fileURL);
      } catch (error) {
        console.log(error);
        continue;
      }

      try {
        var pdfData = new Uint8Array(await readFile(filePath)).buffer;
      } catch (error) {
        console.log(error);
        continue;
      }

      try {
        const pdfDoc = await PDFDocument.load(pdfData);
        pdfDoc.removePage(0);
        var pdfBytes = await pdfDoc.save();
      } catch (error) {
        console.log(error);
        continue;
      }

      try {
        await writeFile(filePath, pdfBytes);
      } catch (error) {
        console.log(error);
        continue;
      }

      //TODO: refresh preview.
    }
  }

  async dispose() {
    PLMainAPI.contextMenuService.unregisterContextMenu(this.id);
    PLExtAPI.extensionPreferenceService.unregister(this.id);

    for (const disposeCallback of this.disposeCallbacks) {
      disposeCallback();
    }
  }
}

async function initialize() {
  const extension = new RemoveFirstPageExtension();
  await extension.initialize();

  return extension;
}

export { initialize };
