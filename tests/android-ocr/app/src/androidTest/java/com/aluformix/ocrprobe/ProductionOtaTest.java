package com.aluformix.ocrprobe;

import android.content.ComponentName;
import android.content.Intent;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.UiDevice;
import androidx.test.uiautomator.UiObject2;
import androidx.test.uiautomator.Until;
import androidx.test.uiautomator.Direction;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.regex.Pattern;
import static org.junit.Assert.*;

/** Instala el APK firmado existente y comprueba la OTA real; no crea cuentas. */
@RunWith(AndroidJUnit4.class)
public class ProductionOtaTest {
    @Test public void downloadsAndLaunchesPublishedUpdate() throws Exception {
        UiDevice device=UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());
        String audience=InstrumentationRegistry.getArguments().getString("audience","cliente");
        assertTrue(audience.equals("cliente") || audience.equals("empresa"));
        String app="com.aluformix."+audience;
        String revision=InstrumentationRegistry.getArguments().getString("revision","28 nov · 1");
        Intent intent=new Intent(Intent.ACTION_MAIN);
        intent.addCategory(Intent.CATEGORY_LAUNCHER);
        intent.setComponent(new ComponentName(app,app+".MainActivity"));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        InstrumentationRegistry.getInstrumentation().getTargetContext().startActivity(intent);
        // El diálogo de actualización puede cubrir el login y retirarlo del árbol accesible.
        UiObject2 download=device.wait(Until.findObject(By.text(Pattern.compile("Descargar",Pattern.CASE_INSENSITIVE))),120000);
        assertNotNull("Debe ofrecer descargar la OTA real",download);
        download.click();
        UiObject2 apply=device.wait(Until.findObject(By.text(Pattern.compile("Aplicar ahora",Pattern.CASE_INSENSITIVE))),180000);
        assertNotNull("La descarga debe terminar y ofrecer aplicar",apply);
        apply.click();
        assertTrue("Debe arrancar con la revisión publicada",device.wait(Until.hasObject(By.textContains(revision)),90000));
        assertTrue("La revisión nueva conserva el login",device.wait(Until.hasObject(By.text("Inicia sesión")),15000));
        device.executeShellCommand("am force-stop "+app);
        InstrumentationRegistry.getInstrumentation().getTargetContext().startActivity(intent);
        assertTrue("La actualización debe persistir tras cerrar y abrir",device.wait(Until.hasObject(By.textContains(revision)),60000));
        if (revision.equals("30 nov · 2") || revision.equals("30 nov · 3")) {
            // Dominio reservado inexistente: comprueba el formulario real y la
            // respuesta neutra de Firebase, sin mensajes a personas ni cuentas nuevas.
            UiObject2 forgot=device.findObject(By.text("Olvidé mi contraseña"));
            if (forgot==null) {
                UiObject2 scroll=device.findObject(By.scrollable(true));
                if(scroll!=null)scroll.scroll(Direction.DOWN,0.8f);
                forgot=device.wait(Until.findObject(By.text("Olvidé mi contraseña")),10000);
            }
            assertNotNull("Debe abrir recuperación",forgot);forgot.click();
            UiObject2 email=device.wait(Until.findObject(By.desc("Correo electrónico")),10000);
            assertNotNull("El correo se puede escribir",email);
            String address="diagnostic-recovery-"+audience+"@example.invalid";
            email.setText(address);
            UiObject2 send=device.findObject(By.text("Enviar instrucciones"));
            assertNotNull(send);send.click();
            UiObject2 edit=device.wait(Until.findObject(By.text("Corregir correo")),45000);
            assertTrue("La solicitud aceptada muestra el correo usado",device.hasObject(By.text(address)));
            assertNotNull("La persona debe poder corregir el correo",edit);edit.click();
            assertEquals(address,device.wait(Until.findObject(By.desc("Correo electrónico")),10000).getText());
        }
        System.out.println("OTA real "+revision+" aplicada y persistente en "+audience+"; sin cuentas ni pedidos.");
    }
}
