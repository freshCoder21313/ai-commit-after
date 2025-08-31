import * as vscode from 'vscode';
import { generateCommitMsg } from './generate-commit-msg';
import { ConfigurationManager } from './config';
import { createCustomAIAPIClient } from './custom-ai-utils';

/**
 * Manages the registration and disposal of commands.
 */
export class CommandManager {
  private disposables: vscode.Disposable[] = [];

  constructor(private context: vscode.ExtensionContext) {}

  registerCommands() {
    this.registerCommand('extension.ai-commit', generateCommitMsg);
    this.registerCommand('extension.configure-ai-commit', () =>
      vscode.commands.executeCommand('workbench.action.openSettings', 'ai-commit')
    );

    // Show available OpenAI models
    this.registerCommand('ai-commit.showAvailableModels', async () => {
      const configManager = ConfigurationManager.getInstance();
      const models = await configManager.getAvailableOpenAIModels();
      const selected = await vscode.window.showQuickPick(models, {
        placeHolder: 'Please select a model'
      });
      
      if (selected) {
        const config = vscode.workspace.getConfiguration('ai-commit');
        await config.update('OPENAI_MODEL', selected, vscode.ConfigurationTarget.Global);
      }
    });

    this.registerCommand('ai-commit.testCustomAISource', async () => {
      const configManager = ConfigurationManager.getInstance();
      const customAISources = configManager.getCustomAISources();

      if (customAISources.length === 0) {
        vscode.window.showInformationMessage('No custom AI sources configured. Please add them in settings.');
        return;
      }

      const quickPickItems = customAISources.map(source => ({
        label: source.name || source.endpoint,
        description: source.modelId,
        source: source
      }));

      const selectedItem = await vscode.window.showQuickPick(quickPickItems, {
        placeHolder: 'Select a custom AI source to test'
      });

      if (selectedItem) {
        const customAIClient = createCustomAIAPIClient(selectedItem.source);
        vscode.window.showInformationMessage(`Testing custom AI source: ${selectedItem.label}...`);
        const success = await customAIClient.testConnection();
        if (success) {
          vscode.window.showInformationMessage(`Custom AI source "${selectedItem.label}" test successful!`);
        } else {
          vscode.window.showErrorMessage(`Custom AI source "${selectedItem.label}" test failed. Check console for details.`);
        }
      }
    });

    /**
     * @deprecated
     * This function is deprecated because Gemini API does not currently support listing models via API.
     * 
     * Show available Gemini models
     */
    /*
    this.registerCommand('ai-commit.showAvailableGeminiModels', async () => {
      const configManager = ConfigurationManager.getInstance();
      const models = await configManager.getAvailableGeminiModels(); // Use the updated function
      const selected = await vscode.window.showQuickPick(models, {
        placeHolder: 'Please select a Gemini model'
      });

      if (selected) {
        const config = vscode.workspace.getConfiguration('ai-commit');
        await config.update('GEMINI_MODEL', selected, vscode.ConfigurationTarget.Global);
      }
    });
    */
  }

  private registerCommand(command: string, handler: (...args: any[]) => any) {
    const disposable = vscode.commands.registerCommand(command, async (...args) => {
      try {
        await handler(...args);
      } catch (error) {
        const result = await vscode.window.showErrorMessage(
          `Failed: ${error.message}`,
          'Retry',
          'Configure'
        );

        if (result === 'Retry') {
          await handler(...args);
        } else if (result === 'Configure') {
          await vscode.commands.executeCommand(
            'workbench.action.openSettings',
            'ai-commit'
          );
        }
      }
    });

    this.disposables.push(disposable);
    this.context.subscriptions.push(disposable);
  }

  dispose() {
    this.disposables.forEach((d) => d.dispose());
  }
}
