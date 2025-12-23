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
        PLAPI.logService.error(`The paper "${paper.title}" does not contain a local file.`, "", true, this.id);
        continue;
      }

      try {
        var pdfData = new Uint8Array(await readFile(filePath)).buffer;
      } catch (error) {
        PLAPI.logService.error(`Unable to read "${filePath}" from storage.`, "", true, this.id);
        continue;
      }

      try {
        const pdfDoc = await PDFDocument.load(pdfData);
        pdfDoc.removePage(0);
        var pdfBytes = await pdfDoc.save();
      } catch (error) {
        PLAPI.logService.error(`Unable to edit the PDF of "${paper.title}".`, "", true, this.id);
        continue;
      }

      try {
        await writeFile(filePath, pdfBytes);
      } catch (error) {
        PLAPI.logService.error(`Unable to write the edited PDF back to "${filePath}".`, "", true, this.id);
        continue;
      }
    }

    await PLAPI.cacheService.updateCache(selectedPapers);
    await PLAPI.uiStateService.setState({ renderRequired: 0 });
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
